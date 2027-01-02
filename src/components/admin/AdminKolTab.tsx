import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Copy, ExternalLink } from 'lucide-react';
import { api, formatVnd } from '../../lib/api';
import { affiliateLink, formatPct } from '../../lib/affiliate';
import {
  Badge, Button, ConfirmDialog, EmptyState, errorText, FilterTabs, Loading, PageHead, Panel, type BadgeTone, type ConfirmRequest, type Notify,
} from './adminUi';
import { CampaignForm, KolForm, MemberForm, PLATFORM_NAMES, PostForm, QuickStats, StatsForm, type Save } from './AdminKolForms';
import { dayText, KolChart } from './KolChart';
import { ListEnd, ListTools, useList, type Choice, type ListMemory, type SortChoice } from './kolLists';
import type { AdminKolView, KolCampaign, KolPost, KolProfile, KolResult, KolVerdict, Product } from '../../types';

const VERDICTS: Record<KolVerdict, { label: string; tone: BadgeTone }> = {
  rehire: { label: 'Đáng thuê lại', tone: 'green' },
  views_only: { label: 'Nhiều xem, ít đơn', tone: 'amber' },
  weak: { label: 'Chưa bù chi phí', tone: 'red' },
  no_data: { label: 'Chưa đủ dữ liệu', tone: 'neutral' },
  reference: { label: 'Kênh tham khảo', tone: 'blue' },
};
const CAMPAIGN_STATUS: Record<KolCampaign['status'], { label: string; tone: BadgeTone }> = {
  upcoming: { label: 'Sắp chạy', tone: 'blue' }, running: { label: 'Đang chạy', tone: 'green' }, ended: { label: 'Đã kết thúc', tone: 'neutral' },
};

const count = (value: number) => value.toLocaleString('vi-VN');
const shown = (value: number | null) => (value === null ? 'không rõ' : count(value));
const money = (value: number | null) => (value === null ? 'Chưa có' : formatVnd(value));
const percent = (value: number | null) => (value === null ? 'Chưa có' : formatPct(value));
const times = (value: number | null) => (value === null ? 'Chưa có' : `${value.toLocaleString('vi-VN', { maximumFractionDigits: 2 })}đ`);
const profitText = (value: number) => (value < 0 ? `Lỗ ${formatVnd(-value)}` : `Lãi ${formatVnd(value)}`);

function Numbers({ items, className = 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6' }: { items: Array<[label: string, value: string, bad?: boolean]>; className?: string }) {
  return (
    <dl className={`grid gap-x-4 gap-y-3 ${className}`}>
      {items.map(([label, value, bad]) => (
        <div key={label}><dt className="text-[13px] text-[#5C6274]">{label}</dt><dd className={`price-num text-[15.5px] font-bold ${bad ? 'text-[#B42318]' : ''}`}>{value}</dd></div>
      ))}
    </dl>
  );
}

const costNumbers = (result: KolResult): Array<[string, string]> => [
  ['Mỗi 1.000 lượt xem', money(result.costPer1000Views)], ['Mỗi tương tác', money(result.costPerInteraction)],
  ['Mỗi đơn', money(result.costPerOrder)], ['Doanh thu / 1đ chi', times(result.revenuePerCost)],
];

type Dialog =
  | { kind: 'kol'; kol?: KolProfile } | { kind: 'campaign'; campaign?: KolCampaign } | { kind: 'member'; campaign: KolCampaign; kolId?: string }
  | { kind: 'post'; campaign: KolCampaign; post?: KolPost } | { kind: 'stats'; post: KolPost } | { kind: 'quick'; posts: KolPost[] };

interface ScreenProps {
  data: AdminKolView;
  products: Product[];
  open: (dialog: Dialog) => void;
  ask: (title: string, body: string, work: () => Promise<AdminKolView>, done: string, label?: string) => void;
  notify: Notify;
  memory: ListMemory;
}

const CAMPAIGN_FILTERS: Choice<KolCampaign>[] = [
  { key: 'all', label: 'Tất cả' }, { key: 'running', label: 'Đang chạy', test: (item) => item.status === 'running' },
  { key: 'upcoming', label: 'Sắp chạy', test: (item) => item.status === 'upcoming' }, { key: 'ended', label: 'Đã kết thúc', test: (item) => item.status === 'ended' },
  { key: 'late', label: 'Có bài trễ hạn', test: (item) => item.overdue > 0 },
];
const CAMPAIGN_SORTS: SortChoice<KolCampaign>[] = [
  { key: 'new', label: 'Mới tạo trước' }, { key: 'ending', label: 'Sắp hết hạn trước', compare: (a, b) => Number(a.status === 'ended') - Number(b.status === 'ended') || a.endDate.localeCompare(b.endDate) },
  { key: 'views', label: 'Nhiều lượt xem', compare: (a, b) => b.result.views - a.result.views }, { key: 'profit', label: 'Lãi cao trước', compare: (a, b) => b.result.profit - a.result.profit },
  { key: 'cost', label: 'Chi phí cao trước', compare: (a, b) => b.result.cost - a.result.cost },
];

function CampaignList({ data, open, memory }: ScreenProps) {
  const list = useList(memory, 'campaigns', data.campaigns, { size: 8, text: (item) => item.name, filters: CAMPAIGN_FILTERS, sorts: CAMPAIGN_SORTS });
  if (!data.campaigns.length) {
    return <EmptyState title="Chưa có chiến dịch nào" action={<Button tone="primary" onClick={() => open({ kind: 'campaign' })}>Tạo chiến dịch</Button>}>Một chiến dịch gom các KOL, bài đăng, ngân sách và kết quả vào một chỗ.</EmptyState>;
  }
  return (
    <div className="space-y-3">
    <ListTools list={list} placeholder="Tìm tên chiến dịch" label="Lọc chiến dịch" />
    <ul className="space-y-3">
      {list.visible.map((campaign) => {
        const { result } = campaign;
        return (
          <li key={campaign.id} className="relative rounded-xl border border-[#E1E4EC] bg-white p-4 hover:border-[#9AA1B2] sm:p-5">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <h2 className="font-heading text-[17px] font-bold"><Link to={`/admin/kol/${campaign.id}`} className="after:absolute after:inset-0 after:rounded-xl">{campaign.name}</Link></h2>
              <Badge tone={CAMPAIGN_STATUS[campaign.status].tone}>{CAMPAIGN_STATUS[campaign.status].label}</Badge>
              {campaign.reference && <Badge tone="blue">Tham khảo</Badge>}
              {campaign.overdue > 0 && <Badge tone="red">{campaign.overdue} bài trễ hạn</Badge>}
              {campaign.budget > 0 && result.cost > campaign.budget && <Badge tone="red">Vượt ngân sách</Badge>}
            </div>
            <p className="price-num -mt-2 mb-3 text-[14px] text-[#5C6274]">{dayText(campaign.startDate)} đến {dayText(campaign.endDate)}, {campaign.members.length} KOL</p>
            <Numbers items={campaign.reference ? [
              ['Lượt xem', count(result.views)], ['Tương tác', count(result.interactions)], ['Tỷ lệ tương tác', percent(result.engagementPct)], ['Bài đã đăng', count(campaign.posted)],
            ] : [
              ['Lượt xem', count(result.views)], ['Tỷ lệ tương tác', percent(result.engagementPct)], ['Đơn', count(result.orders)],
              ['Doanh thu', formatVnd(result.revenue)], ['Chi phí', formatVnd(result.cost)], campaign.posted ? ['Kết quả', profitText(result.profit), result.profit < 0] : ['Kết quả', 'Chưa có'],
            ]} />
          </li>
        );
      })}
    </ul>
    <ListEnd list={list} unit="chiến dịch" />
    </div>
  );
}

const WEEK = 7 * 86_400_000;
const POST_SORTS: SortChoice<KolPost>[] = [
  { key: 'new', label: 'Mới thêm trước' }, { key: 'posted', label: 'Mới đăng trước', compare: (a, b) => b.postedAt.localeCompare(a.postedAt) },
  { key: 'deadline', label: 'Hạn đăng gần nhất', compare: (a, b) => Number(Boolean(a.url)) - Number(Boolean(b.url)) || (a.deadline || '9999').localeCompare(b.deadline || '9999') },
  { key: 'views', label: 'Nhiều lượt xem', compare: (a, b) => b.result.views - a.result.views }, { key: 'rate', label: 'Tỷ lệ tương tác cao', compare: (a, b) => (b.result.engagementPct ?? -1) - (a.result.engagementPct ?? -1) },
  { key: 'orders', label: 'Nhiều đơn', compare: (a, b) => b.result.orders - a.result.orders },
];

/** Posts of one campaign, or of all of them when no campaign is given. */
function PostList({ posts, campaign, data, open, ask, notify, memory }: ScreenProps & { posts: KolPost[]; campaign?: KolCampaign }) {
  const kols = new Map(data.kols.map((kol) => [kol.id, kol]));
  const campaigns = new Map(data.campaigns.map((entry) => [entry.id, entry]));
  const stale = (post: KolPost) => {
    const last = post.stats.at(-1);
    return Boolean(post.url) && campaigns.get(post.campaignId)?.status !== 'ended' && (!last || Date.parse(data.today) - Date.parse(last.date) >= WEEK);
  };
  const list = useList(memory, campaign ? `posts-${campaign.id}` : 'posts', posts, {
    size: 10, sorts: POST_SORTS,
    text: (post) => `${post.title} ${kols.get(post.kolId)?.name} ${PLATFORM_NAMES[post.platform]} ${post.subId} ${campaign ? '' : campaigns.get(post.campaignId)?.name}`,
    filters: [
      { key: 'all', label: 'Tất cả' }, { key: 'stale', label: 'Cần cập nhật số liệu', test: stale }, { key: 'late', label: 'Trễ hạn', test: (post) => post.overdue },
      { key: 'waiting', label: 'Chờ đăng', test: (post) => !post.url && !post.overdue }, { key: 'online', label: 'Đã đăng', test: (post) => Boolean(post.url) },
    ],
  });
  const copy = async (post: KolPost, code: string) => {
    try {
      await navigator.clipboard.writeText(affiliateLink(post.productId ? `/product/${post.productId}` : '/shop', code, post.subId));
      notify('Đã sao chép link mua. Gửi cho KOL để gắn vào bài.');
    } catch { notify('Trình duyệt chưa cho sao chép. Vui lòng thử lại.', 'warning'); }
  };
  const online = list.visible.filter((post) => post.url);
  return (
    <div className="space-y-4">
      <ListTools list={list} placeholder="Tìm bài, KOL, kênh" label="Lọc bài đăng">
        {online.length > 1 && <Button onClick={() => open({ kind: 'quick', posts: online })}>Nhập nhanh {online.length} bài</Button>}
        {campaign && campaign.members.length > 0 && <Button tone="primary" onClick={() => open({ kind: 'post', campaign })}>Thêm bài đăng</Button>}
      </ListTools>
      {!posts.length && <p className="text-[14.5px] text-[#5C6274]">{campaign?.members.length === 0 ? 'Thêm KOL vào chiến dịch trước, rồi thêm bài đăng.' : campaign ? 'Chưa có bài nào. Có thể thêm bài trước khi KOL đăng để lấy link mua.' : 'Chưa có bài nào. Mở một chiến dịch để thêm bài đăng.'}</p>}
      <ul className="divide-y divide-[#E6E8EF]">
        {list.visible.map((post) => {
          const kol = kols.get(post.kolId);
          const home = campaigns.get(post.campaignId)!;
          const last = post.stats.at(-1);
          const { result } = post;
          return (
            <li key={post.id} className="grid gap-3 py-4 first:pt-0 last:pb-0 lg:grid-cols-[minmax(0,1fr)_330px] lg:gap-x-6">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2"><strong className="text-[15px]">{post.title}</strong>
                  {!post.url && (post.overdue ? <Badge tone="red">Trễ hạn</Badge> : <Badge tone="blue">Chờ đăng</Badge>)}
                  {stale(post) && <Badge tone="amber">Cần cập nhật số liệu</Badge>}</p>
                <p className="price-num text-[13.5px] text-[#5C6274]">{kol?.name}, {PLATFORM_NAMES[post.platform]}. {post.url ? `Đăng ${dayText(post.postedAt)}.` : post.deadline ? `Hạn đăng ${dayText(post.deadline)}.` : 'Chưa đặt hạn đăng.'}
                  {!campaign && <> <Link to={`/admin/kol/${home.id}?muc=bai-dang`} className="font-semibold text-[#2F45C5] hover:underline">{home.name}</Link></>}</p>
                {last && <p className="price-num text-[13.5px] text-[#5C6274]">Thích {shown(result.likes)}, bình luận {shown(result.comments)}, chia sẻ {shown(result.shares)}. Số liệu ngày {dayText(last.date)}.</p>}
                {!kol?.reference && !kol?.partnerCode && <p className="text-[14px] text-[#7A3E06]">Chưa có link mua: hãy gắn mã tiếp thị trong hồ sơ của {kol?.name}.</p>}
                {kol?.partnerCode && !kol.linkActive && <p className="text-[14px] text-[#7A3E06]">Mã tiếp thị của {kol.name} đang tạm dừng nên link mua chưa tính đơn.</p>}
              </div>
              {post.url && <Numbers className={kol?.reference ? 'grid-cols-2' : 'grid-cols-4'} items={[['Lượt xem', count(result.views)], ['Tương tác', percent(result.engagementPct)],
                ...(kol?.reference ? [] : [['Bấm link', count(result.clicks)], ['Đơn', count(result.orders)]] as Array<[string, string]>)]} />}
              <div className="flex flex-wrap items-center gap-2 lg:col-span-2">
                {post.url ? <Button onClick={() => open({ kind: 'stats', post })} aria-label={`Nhập số liệu ${post.title}`}>Nhập số liệu</Button>
                  : <Button onClick={() => open({ kind: 'post', campaign: home, post })}>Thêm link bài đăng</Button>}
                {kol?.partnerCode && <Button onClick={() => copy(post, kol.partnerCode)}><Copy className="h-4 w-4" /> Sao chép link mua</Button>}
                {post.url && !post.sample && <a href={post.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 px-2 text-[14.5px] font-semibold text-[#2F45C5] hover:underline lg:min-h-10"><ExternalLink className="h-4 w-4" /> Xem bài</a>}
                {post.sample && <span className="px-1 text-[13.5px] text-[#5C6274]">Bài minh họa, không có trang để mở</span>}
                {post.url && <Button tone="quiet" onClick={() => open({ kind: 'post', campaign: home, post })} aria-label={`Sửa bài ${post.title}`}>Sửa</Button>}
                <Button tone="quiet" onClick={() => ask(`Xóa bài “${post.title}”?`, 'Số liệu đã nhập của bài bị xóa. Đơn qua link vẫn giữ nhưng không còn tính vào chiến dịch.', () => api.deleteKolPost(post.id), 'Đã xóa bài đăng.')} aria-label={`Xóa bài ${post.title}`}>Xóa</Button>
              </div>
            </li>
          );
        })}
      </ul>
      <ListEnd list={list} unit="bài đăng" />
    </div>
  );
}

const AllPosts = (props: ScreenProps) => <Panel><PostList {...props} posts={props.data.posts} /></Panel>;

type Member = KolCampaign['members'][number];

function Members({ campaign, data, open, ask, memory }: ScreenProps & { campaign: KolCampaign }) {
  const kols = new Map(data.kols.map((kol) => [kol.id, kol]));
  const list = useList<Member>(memory, `members-${campaign.id}`, campaign.members, {
    size: 10, text: (member) => kols.get(member.kolId)?.name || '',
    sorts: [
      { key: 'added', label: 'Theo thứ tự thêm' }, { key: 'views', label: 'Nhiều lượt xem', compare: (a, b) => b.result.views - a.result.views },
      { key: 'orders', label: 'Nhiều đơn', compare: (a, b) => b.result.orders - a.result.orders }, { key: 'cost', label: 'Chi phí cao trước', compare: (a, b) => b.result.cost - a.result.cost },
    ],
  });
  return (
    <Panel>
      <div className="space-y-4">
        <ListTools list={list} placeholder="Tìm tên KOL" label="Lọc KOL"><Button tone="primary" onClick={() => open({ kind: 'member', campaign })}>Thêm KOL</Button></ListTools>
        {!campaign.members.length && <p className="text-[14.5px] text-[#5C6274]">Chưa có KOL nào. Thêm KOL trước, rồi thêm bài đăng.</p>}
        <ul className="divide-y divide-[#E6E8EF]">
          {list.visible.map((member) => {
            const kol = kols.get(member.kolId);
            return (
              <li key={member.kolId} className="py-4 first:pt-0 last:pb-0">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div><strong className="text-[15px]">{kol?.name}</strong>
                    <p className="text-[13.5px] text-[#5C6274]">{kol?.reference ? 'Kênh tham khảo, không có chi phí' : `Phí thuê ${formatVnd(member.fee)}, hàng tặng ${formatVnd(member.giftCost)}, hoa hồng ${formatVnd(member.result.commission)}`}</p></div>
                  <div className="flex gap-2">{!kol?.reference && <Button onClick={() => open({ kind: 'member', campaign, kolId: member.kolId })} aria-label={`Sửa chi phí của ${kol?.name}`}>Sửa chi phí</Button>}
                    <Button onClick={() => ask(`Bỏ ${kol?.name} khỏi chiến dịch?`, 'Phí thuê và hàng tặng của KOL này không còn tính vào chiến dịch.', () => api.deleteKolMember(campaign.id, member.kolId), 'Đã bỏ KOL khỏi chiến dịch.', 'Bỏ khỏi chiến dịch')} aria-label={`Bỏ ${kol?.name}`}>Bỏ</Button></div>
                </div>
                <Numbers items={kol?.reference ? [['Lượt xem', count(member.result.views)], ['Tương tác', count(member.result.interactions)], ['Tỷ lệ tương tác', percent(member.result.engagementPct)]]
                  : [['Lượt xem', count(member.result.views)], ['Đơn', count(member.result.orders)], ...costNumbers(member.result)]} />
              </li>
            );
          })}
        </ul>
        <ListEnd list={list} unit="KOL" />
      </div>
    </Panel>
  );
}

const DETAIL_TABS = ['', 'kol', 'bai-dang'] as const;
type DetailTab = typeof DETAIL_TABS[number];

function CampaignDetail({ campaign, ...screen }: ScreenProps & { campaign: KolCampaign }) {
  const { data, open, ask } = screen;
  const { result } = campaign;
  // In the address, so a reload or the back button keeps the part that was open
  const [params, setParams] = useSearchParams();
  const tab = DETAIL_TABS.find((key) => key === params.get('muc')) || '';
  const posts = data.posts.filter((post) => post.campaignId === campaign.id);
  const left = campaign.budget - result.cost;
  return (
    <div className="space-y-4">
      <Link to="/admin/kol" className="inline-flex min-h-11 items-center gap-2 text-[14.5px] font-semibold text-[#2F45C5] hover:underline"><ArrowLeft className="h-4 w-4" /> Tất cả chiến dịch</Link>
      <PageHead title={campaign.name} hint={<>{CAMPAIGN_STATUS[campaign.status].label}, từ {dayText(campaign.startDate)} đến {dayText(campaign.endDate)}.{campaign.note && ` ${campaign.note}`}</>}>
        <Button onClick={() => open({ kind: 'campaign', campaign })}>Sửa</Button>
        <Button onClick={() => ask(`Xóa ${campaign.name}?`, `Xóa cả ${posts.length} bài đăng và số liệu của chiến dịch. Hồ sơ KOL và đơn hàng vẫn giữ. Không lấy lại được.`, () => api.deleteKolCampaign(campaign.id), 'Đã xóa chiến dịch.')}>Xóa</Button>
      </PageHead>
      {campaign.reference && <p className="rounded-lg bg-[#E8ECFB] px-4 py-3 text-[14.5px] text-[#2336A3]">Video công khai của các kênh không hợp tác với FitMate, chỉ để tham khảo. Mỗi bài ghi ngày xem số liệu, số hiện nay có thể đã khác.</p>}
      <FilterTabs<DetailTab> label="Phần của chiến dịch" value={tab} onChange={(key) => setParams(key ? { muc: key } : {}, { replace: true })} options={[
        { key: '', label: 'Tổng quan' }, { key: 'kol', label: 'KOL tham gia', count: campaign.members.length }, { key: 'bai-dang', label: 'Bài đăng, video', count: posts.length },
      ]} />
      {tab === 'kol' && <Members campaign={campaign} {...screen} />}
      {tab === 'bai-dang' && <Panel><PostList key={campaign.id} {...screen} posts={posts} campaign={campaign} /></Panel>}
      {tab === '' && <>
      <Panel title={campaign.reference ? 'Số liệu công khai' : 'Từ lượt xem đến đơn hàng'}>
        <Numbers items={[
          ['Lượt xem', count(result.views)], ['Tương tác', count(result.interactions)], ['Tỷ lệ tương tác', percent(result.engagementPct)],
          ...(campaign.reference ? [] : [['Bấm link mua', count(result.clicks)], ['Đơn', count(result.orders)], ['Doanh thu', formatVnd(result.revenue)]] as Array<[string, string]>),
        ]} />
      </Panel>

      {!campaign.reference && <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Chi phí và lãi lỗ" hint="Chưa trừ phí giao hàng, đóng gói và thuế.">
          <dl className="divide-y divide-[#EEF0F4] text-[14.5px]">
            {([['Doanh thu từ link của KOL', result.revenue], ['Giá vốn hàng đã bán', -result.goodsCost], ['Phí thuê', -result.fee], ['Hàng tặng', -result.giftCost], ['Hoa hồng', -result.commission]] as const).map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 py-2"><dt>{label}</dt><dd className="price-num">{value < 0 ? `−${formatVnd(-value)}` : formatVnd(value || 0)}</dd></div>
            ))}
            <div className="flex justify-between gap-4 py-2 text-[16px] font-bold"><dt>Còn lại</dt><dd className={`price-num ${result.profit < 0 ? 'text-[#B42318]' : ''}`}>{profitText(result.profit)}</dd></div>
          </dl>
        </Panel>
        <Panel title="Chi phí bỏ ra có đáng không">
          <Numbers className="grid-cols-2" items={costNumbers(result)} />
          <div className="mt-4 border-t border-[#EEF0F4] pt-4 text-[14.5px]">
            {campaign.budget > 0 ? (
              <>
                <p className="price-num flex flex-wrap justify-between gap-2"><span>Chi phí <strong>{formatVnd(result.cost)}</strong> trong {formatVnd(campaign.budget)}</span>
                  <span className={left < 0 ? 'font-semibold text-[#B42318]' : 'text-[#5C6274]'}>{left < 0 ? `Vượt ${formatVnd(-left)}` : `Còn ${formatVnd(left)}`}</span></p>
                <div className="mt-2 h-2 rounded-full bg-[#EEF0F4]" aria-hidden><div className={`h-full rounded-full ${left < 0 ? 'bg-[#B42318]' : 'bg-[#2F45C5]'}`} style={{ width: `${Math.min(100, (result.cost / campaign.budget) * 100)}%` }} /></div>
              </>
            ) : <p className="text-[#5C6274]">Chi phí <strong className="price-num">{formatVnd(result.cost)}</strong>. Chưa đặt ngân sách.</p>}
          </div>
        </Panel>
      </div>}

      {posts.length > 0 && <KolChart posts={posts} />}
      </>}
    </div>
  );
}

const RANK_FILTERS: Choice<KolProfile>[] = [
  { key: 'all', label: 'Tất cả' }, ...(Object.keys(VERDICTS) as KolVerdict[]).filter((key) => key !== 'reference').map((key) => ({ key, label: VERDICTS[key].label, test: (kol: KolProfile) => kol.verdict === key })),
];
const RANK_SORTS: SortChoice<KolProfile>[] = [
  { key: 'rank', label: 'Theo thứ hạng' }, { key: 'views', label: 'Nhiều lượt xem', compare: (a, b) => b.result.views - a.result.views },
  { key: 'rate', label: 'Tỷ lệ tương tác cao', compare: (a, b) => (b.result.engagementPct ?? -1) - (a.result.engagementPct ?? -1) },
  { key: 'orders', label: 'Nhiều đơn', compare: (a, b) => b.result.orders - a.result.orders }, { key: 'profit', label: 'Lãi cao trước', compare: (a, b) => b.result.profit - a.result.profit },
];

function Ranking({ data, open, memory }: ScreenProps) {
  const hired = data.kols.filter((kol) => !kol.reference);
  const place = new Map(hired.map((kol, index) => [kol.id, index + 1]));
  const list = useList(memory, 'ranking', hired, { size: 10, text: (kol) => `${kol.name} ${PLATFORM_NAMES[kol.platform]}`, filters: RANK_FILTERS, sorts: RANK_SORTS });
  if (!hired.length) return <EmptyState title="Chưa có KOL nào để xếp hạng" action={<Button tone="primary" onClick={() => open({ kind: 'kol' })}>Thêm KOL</Button>} />;
  return (
    <>
      <p className="max-w-[75ch] text-[14.5px] text-[#5C6274]">Gộp mọi chiến dịch đã có bài đăng. KOL bán được đủ bù giá vốn và chi phí đứng trước, sau đó xếp theo doanh thu trên mỗi đồng chi. Bài mới đăng được chờ 7 ngày, bằng thời gian link còn tính đơn.{hired.length < data.kols.length && ' Kênh tham khảo không được xếp hạng.'}</p>
      <ListTools list={list} placeholder="Tìm tên KOL, kênh" label="Lọc KOL" />
      <ol className="space-y-3">
        {list.visible.map((kol) => (
          <li key={kol.id} className="rounded-xl border border-[#E1E4EC] bg-white p-4 sm:p-5">
            <div className="mb-3 flex items-start gap-3">
              <span className="price-num flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EEF0F4] text-[14.5px] font-bold">{kol.verdict === 'no_data' ? '–' : place.get(kol.id)}</span>
              <div><p className="flex flex-wrap items-center gap-2"><strong className="text-[15.5px]">{kol.name}</strong><Badge tone={VERDICTS[kol.verdict].tone}>{VERDICTS[kol.verdict].label}</Badge></p>
                <p className="text-[14px] text-[#5C6274]">{kol.reason}</p></div>
            </div>
            {kol.posted > 0 && (
              <Numbers className="grid-cols-2 sm:grid-cols-4" items={[
                ['Lượt xem', count(kol.result.views)], ['Tỷ lệ tương tác', percent(kol.result.engagementPct)], ['Đơn', count(kol.result.orders)], ['Doanh thu', formatVnd(kol.result.revenue)],
                ['Chi phí', formatVnd(kol.result.cost)], ['Chi cho 1.000 lượt xem', money(kol.result.costPer1000Views)], ['Doanh thu / 1đ chi', times(kol.result.revenuePerCost)],
                ['Kết quả', profitText(kol.result.profit), kol.result.profit < 0],
              ]} />
            )}
          </li>
        ))}
      </ol>
      <ListEnd list={list} unit="KOL" />
    </>
  );
}

const PROFILE_FILTERS: Choice<KolProfile>[] = [
  { key: 'all', label: 'Tất cả' }, ...(Object.keys(PLATFORM_NAMES) as Array<keyof typeof PLATFORM_NAMES>).map((key) => ({ key, label: PLATFORM_NAMES[key], test: (kol: KolProfile) => kol.platform === key })),
  { key: 'no-code', label: 'Chưa gắn mã', test: (kol) => !kol.reference && !kol.partnerCode },
];
const PROFILE_SORTS: SortChoice<KolProfile>[] = [
  { key: 'name', label: 'Tên A đến Z', compare: (a, b) => a.name.localeCompare(b.name, 'vi') }, { key: 'followers', label: 'Nhiều người theo dõi', compare: (a, b) => b.followers - a.followers },
  { key: 'posted', label: 'Nhiều bài đã đăng', compare: (a, b) => b.posted - a.posted },
];

function Profiles({ data, open, ask, memory }: ScreenProps) {
  const list = useList(memory, 'profiles', data.kols, { size: 10, text: (kol) => `${kol.name} ${kol.partnerCode} ${kol.contact} ${kol.note}`, filters: PROFILE_FILTERS, sorts: PROFILE_SORTS });
  if (!data.kols.length) return <EmptyState title="Chưa có hồ sơ KOL" action={<Button tone="primary" onClick={() => open({ kind: 'kol' })}>Thêm KOL</Button>} />;
  return (
    <div className="space-y-3">
    <ListTools list={list} placeholder="Tìm tên, mã, ghi chú" label="Lọc hồ sơ" />
    <ul className="divide-y divide-[#E6E8EF] rounded-xl border border-[#E1E4EC] bg-white empty:hidden">
      {list.visible.map((kol) => (
        <li key={kol.id} className="flex flex-col gap-3 p-4 text-[14.5px] lg:flex-row lg:items-center">
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2"><strong>{kol.name}</strong>{kol.reference && <Badge tone="blue">Kênh tham khảo</Badge>}{!kol.reference && !kol.partnerCode && <Badge tone="amber">Chưa gắn mã tiếp thị</Badge>}{kol.partnerCode && !kol.linkActive && <Badge tone="amber">Mã đang tạm dừng</Badge>}</p>
            <p className="price-num text-[#5C6274]">{kol.channelUrl ? <a href={kol.channelUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#2F45C5] hover:underline">{PLATFORM_NAMES[kol.platform]}</a> : PLATFORM_NAMES[kol.platform]}, {kol.followers ? `${count(kol.followers)} người theo dõi` : 'chưa nhập số người theo dõi'}{kol.partnerCode && `, mã ${kol.partnerCode}`}</p>
            {(kol.contact || kol.note) && <p className="break-words text-[#5C6274]">{[kol.contact, kol.note].filter(Boolean).join('. ')}</p>}
          </div>
          <p className="price-num text-[#5C6274] lg:w-[215px]">{kol.campaigns} chiến dịch, {kol.posted} bài đã đăng</p>
          <div className="flex gap-2"><Button onClick={() => open({ kind: 'kol', kol })} aria-label={`Sửa hồ sơ ${kol.name}`}>Sửa</Button>
            <Button onClick={() => ask(`Xóa hồ sơ ${kol.name}?`, 'Chỉ xóa được khi KOL không nằm trong chiến dịch nào. Tài khoản tiếp thị liên kết vẫn giữ.', () => api.deleteKolProfile(kol.id), 'Đã xóa hồ sơ.')} aria-label={`Xóa hồ sơ ${kol.name}`}>Xóa</Button></div>
        </li>
      ))}
    </ul>
    <ListEnd list={list} unit="hồ sơ" />
    </div>
  );
}

const TABS = { '': CampaignList, 'bai-dang': AllPosts, 'xep-hang': Ranking, 'ho-so': Profiles };
type Tab = keyof typeof TABS;

export function AdminKolTab({ products, view, notify, onChange }: { products: Product[]; view: string; notify: Notify; onChange: () => void }) {
  const [data, setData] = useState<AdminKolView | null>(null);
  const [failed, setFailed] = useState(false);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [syncing, setSyncing] = useState(false);
  const memory = useRef({}) as ListMemory;
  const navigate = useNavigate();
  const load = useCallback(async () => {
    try {
      setData(await api.getAdminKol());
      setFailed(false);
    } catch { setFailed(true); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const save: Save = async (work, message) => {
    try {
      setData(await work);
      onChange();
      notify(message);
      return true;
    } catch (error) {
      notify(errorText(error, 'Chưa lưu được. Vui lòng thử lại.'), 'warning');
      return false;
    }
  };
  const ask: ScreenProps['ask'] = (title, body, work, done, label = 'Xóa') => setConfirm({
    title, body, confirmLabel: label, danger: true,
    action: async () => { setData(await work()); onChange(); notify(done); },
  });
  const sync = async () => {
    setSyncing(true);
    try {
      const next = await api.syncKolYoutube();
      setData(next);
      onChange();
      const missing = next.sync?.missing || [];
      notify(`Đã lấy số liệu ${next.sync?.updated || 0} bài YouTube.${missing.length ? ` Không tìm thấy video: ${missing.join(', ')}.` : ''}`, missing.length ? 'warning' : 'success');
    } catch (error) { notify(errorText(error, 'Chưa lấy được số liệu YouTube.'), 'warning'); }
    finally { setSyncing(false); }
  };

  if (!data) return failed ? <EmptyState title="Chưa tải được dữ liệu KOL" action={<Button onClick={load}>Thử lại</Button>} /> : <Loading />;

  const screen: ScreenProps = { data, products, open: setDialog, ask, notify, memory };
  const campaign = data.campaigns.find((entry) => entry.id === view);
  const tab: Tab = view in TABS ? view as Tab : '';
  const Screen = TABS[tab];
  const close = () => setDialog(null);
  return (
    <>
      {campaign ? <CampaignDetail key={campaign.id} campaign={campaign} {...screen} /> : (
        <div className="space-y-4">
          <PageHead title="Chiến dịch KOL" hint={`Theo dõi bài đăng, chi phí và đơn hàng mà KOL mang về. ${data.youtubeReady ? 'YouTube lấy số liệu bằng nút bên cạnh, các kênh khác nhập tay.' : 'Số liệu đang nhập tay. Thêm khóa YOUTUBE_API_KEY để lấy số liệu YouTube bằng một nút.'}`}>
            {data.youtubeReady && <Button busy={syncing} onClick={sync}>Lấy số liệu YouTube</Button>}
            <Button onClick={() => setDialog({ kind: 'kol' })}>Thêm KOL</Button>
            <Button tone="primary" onClick={() => setDialog({ kind: 'campaign' })}>Tạo chiến dịch</Button>
          </PageHead>
          <FilterTabs label="Mục" value={tab} onChange={(key) => navigate(key ? `/admin/kol/${key}` : '/admin/kol')} options={[
            { key: '', label: 'Chiến dịch', count: data.campaigns.length }, { key: 'bai-dang', label: 'Bài đăng', count: data.posts.length }, { key: 'xep-hang', label: 'Xếp hạng KOL' }, { key: 'ho-so', label: 'Hồ sơ KOL', count: data.kols.length },
          ]} />
          <Screen {...screen} />
        </div>
      )}
      {dialog?.kind === 'kol' && <KolForm kol={dialog.kol} view={data} save={save} onClose={close} />}
      {dialog?.kind === 'campaign' && <CampaignForm campaign={dialog.campaign} products={products} today={data.today} save={save} onClose={close} />}
      {dialog?.kind === 'member' && <MemberForm campaign={dialog.campaign} kolId={dialog.kolId} view={data} save={save} onClose={close} />}
      {dialog?.kind === 'post' && <PostForm campaign={dialog.campaign} post={dialog.post} view={data} products={products} save={save} onClose={close} />}
      {dialog?.kind === 'stats' && <StatsForm post={data.posts.find((post) => post.id === dialog.post.id) || dialog.post} today={data.today} save={save} onClose={close} />}
      {dialog?.kind === 'quick' && <QuickStats posts={dialog.posts} names={new Map(data.kols.map((kol) => [kol.id, kol.name]))} today={data.today} save={save} onClose={close} />}
      {confirm && <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} notify={notify} />}
    </>
  );
}
