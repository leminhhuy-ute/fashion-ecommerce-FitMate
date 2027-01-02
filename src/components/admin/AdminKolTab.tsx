import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Copy, ExternalLink } from 'lucide-react';
import { api, formatVnd } from '../../lib/api';
import { affiliateLink, formatPct } from '../../lib/affiliate';
import {
  Badge, Button, ConfirmDialog, EmptyState, errorText, FilterTabs, Loading, PageHead, Panel, type BadgeTone, type ConfirmRequest, type Notify,
} from './adminUi';
import { CampaignForm, KolForm, MemberForm, PLATFORM_NAMES, PostForm, StatsForm, type Save } from './AdminKolForms';
import { dayText, KolChart } from './KolChart';
import type { AdminKolView, KolCampaign, KolPost, KolProfile, KolResult, KolVerdict, Product } from '../../types';

const VERDICTS: Record<KolVerdict, { label: string; tone: BadgeTone }> = {
  rehire: { label: 'Đáng thuê lại', tone: 'green' },
  views_only: { label: 'Nhiều xem, ít đơn', tone: 'amber' },
  weak: { label: 'Chưa bù chi phí', tone: 'red' },
  no_data: { label: 'Chưa đủ dữ liệu', tone: 'neutral' },
};
const CAMPAIGN_STATUS: Record<KolCampaign['status'], { label: string; tone: BadgeTone }> = {
  upcoming: { label: 'Sắp chạy', tone: 'blue' }, running: { label: 'Đang chạy', tone: 'green' }, ended: { label: 'Đã kết thúc', tone: 'neutral' },
};

const count = (value: number) => value.toLocaleString('vi-VN');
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
  | { kind: 'post'; campaign: KolCampaign; post?: KolPost } | { kind: 'stats'; post: KolPost };

interface ScreenProps {
  data: AdminKolView;
  products: Product[];
  open: (dialog: Dialog) => void;
  ask: (title: string, body: string, work: () => Promise<AdminKolView>, done: string, label?: string) => void;
  notify: Notify;
}

function CampaignList({ data, open }: ScreenProps) {
  if (!data.campaigns.length) {
    return <EmptyState title="Chưa có chiến dịch nào" action={<Button tone="primary" onClick={() => open({ kind: 'campaign' })}>Tạo chiến dịch</Button>}>Một chiến dịch gom các KOL, bài đăng, ngân sách và kết quả vào một chỗ.</EmptyState>;
  }
  return (
    <ul className="space-y-3">
      {data.campaigns.map((campaign) => {
        const { result } = campaign;
        // Before the first post is online, the fee alone is not a loss yet
        const online = data.posts.some((post) => post.campaignId === campaign.id && post.url);
        return (
          <li key={campaign.id} className="relative rounded-xl border border-[#E1E4EC] bg-white p-4 hover:border-[#9AA1B2] sm:p-5">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <h2 className="font-heading text-[17px] font-bold"><Link to={`/admin/kol/${campaign.id}`} className="after:absolute after:inset-0 after:rounded-xl">{campaign.name}</Link></h2>
              <Badge tone={CAMPAIGN_STATUS[campaign.status].tone}>{CAMPAIGN_STATUS[campaign.status].label}</Badge>
              {campaign.overdue > 0 && <Badge tone="red">{campaign.overdue} bài trễ hạn</Badge>}
              {campaign.budget > 0 && result.cost > campaign.budget && <Badge tone="red">Vượt ngân sách</Badge>}
            </div>
            <p className="price-num -mt-2 mb-3 text-[14px] text-[#5C6274]">{dayText(campaign.startDate)} đến {dayText(campaign.endDate)}, {campaign.members.length} KOL</p>
            <Numbers items={[
              ['Lượt xem', count(result.views)], ['Tỷ lệ tương tác', percent(result.engagementPct)], ['Đơn', count(result.orders)],
              ['Doanh thu', formatVnd(result.revenue)], ['Chi phí', formatVnd(result.cost)], online ? ['Kết quả', profitText(result.profit), result.profit < 0] : ['Kết quả', 'Chưa có'],
            ]} />
          </li>
        );
      })}
    </ul>
  );
}

function CampaignDetail({ campaign, data, products, open, ask, notify }: ScreenProps & { campaign: KolCampaign }) {
  const { result } = campaign;
  const posts = data.posts.filter((post) => post.campaignId === campaign.id);
  const kols = new Map(data.kols.map((kol) => [kol.id, kol]));
  const left = campaign.budget - result.cost;
  const copy = async (post: KolPost) => {
    const code = kols.get(post.kolId)?.partnerCode;
    if (!code) return;
    try {
      await navigator.clipboard.writeText(affiliateLink(post.productId ? `/product/${post.productId}` : '/shop', code, post.subId));
      notify('Đã sao chép link mua. Gửi cho KOL để gắn vào bài.');
    } catch { notify('Trình duyệt chưa cho sao chép. Vui lòng thử lại.', 'warning'); }
  };
  return (
    <div className="space-y-4">
      <Link to="/admin/kol" className="inline-flex min-h-11 items-center gap-2 text-[14.5px] font-semibold text-[#2F45C5] hover:underline"><ArrowLeft className="h-4 w-4" /> Tất cả chiến dịch</Link>
      <PageHead title={campaign.name} hint={<>{CAMPAIGN_STATUS[campaign.status].label}, từ {dayText(campaign.startDate)} đến {dayText(campaign.endDate)}.{campaign.note && ` ${campaign.note}`}</>}>
        <Button onClick={() => open({ kind: 'campaign', campaign })}>Sửa</Button>
        <Button onClick={() => ask(`Xóa ${campaign.name}?`, `Xóa cả ${posts.length} bài đăng và số liệu của chiến dịch. Hồ sơ KOL và đơn hàng vẫn giữ. Không lấy lại được.`, () => api.deleteKolCampaign(campaign.id), 'Đã xóa chiến dịch.')}>Xóa</Button>
      </PageHead>

      <Panel title="Từ lượt xem đến đơn hàng">
        <Numbers items={[
          ['Lượt xem', count(result.views)], ['Tương tác', count(result.interactions)], ['Tỷ lệ tương tác', percent(result.engagementPct)],
          ['Bấm link mua', count(result.clicks)], ['Đơn', count(result.orders)], ['Doanh thu', formatVnd(result.revenue)],
        ]} />
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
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
      </div>

      {posts.length > 0 && <KolChart posts={posts} />}

      <Panel title={`KOL tham gia (${campaign.members.length})`} action={<Button onClick={() => open({ kind: 'member', campaign })}>Thêm KOL</Button>}>
        {!campaign.members.length && <p className="text-[14.5px] text-[#5C6274]">Chưa có KOL nào. Thêm KOL trước, rồi thêm bài đăng.</p>}
        <ul className="divide-y divide-[#E6E8EF]">
          {campaign.members.map((member) => {
            const kol = kols.get(member.kolId);
            return (
              <li key={member.kolId} className="py-4 first:pt-0 last:pb-0">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div><strong className="text-[15px]">{kol?.name}</strong>
                    <p className="text-[13.5px] text-[#5C6274]">Phí thuê {formatVnd(member.fee)}, hàng tặng {formatVnd(member.giftCost)}, hoa hồng {formatVnd(member.result.commission)}</p></div>
                  <div className="flex gap-2"><Button onClick={() => open({ kind: 'member', campaign, kolId: member.kolId })} aria-label={`Sửa chi phí của ${kol?.name}`}>Sửa chi phí</Button>
                    <Button onClick={() => ask(`Bỏ ${kol?.name} khỏi chiến dịch?`, 'Phí thuê và hàng tặng của KOL này không còn tính vào chiến dịch.', () => api.deleteKolMember(campaign.id, member.kolId), 'Đã bỏ KOL khỏi chiến dịch.', 'Bỏ khỏi chiến dịch')} aria-label={`Bỏ ${kol?.name}`}>Bỏ</Button></div>
                </div>
                <Numbers items={[['Lượt xem', count(member.result.views)], ['Đơn', count(member.result.orders)], ...costNumbers(member.result)]} />
              </li>
            );
          })}
        </ul>
      </Panel>

      <Panel title={`Bài đăng, video (${posts.length})`} action={campaign.members.length > 0 && <Button tone="primary" onClick={() => open({ kind: 'post', campaign })}>Thêm bài đăng</Button>}>
        {!posts.length && <p className="text-[14.5px] text-[#5C6274]">Chưa có bài nào. Có thể thêm bài trước khi KOL đăng để lấy link mua.</p>}
        <ul className="divide-y divide-[#E6E8EF]">
          {posts.map((post) => {
            const kol = kols.get(post.kolId);
            const last = post.stats.at(-1);
            return (
              <li key={post.id} className="space-y-3 py-4 first:pt-0 last:pb-0">
                <div>
                  <p className="flex flex-wrap items-center gap-2"><strong className="text-[15px]">{post.title}</strong>
                    {post.url ? <Badge tone="green">Đã đăng</Badge> : post.overdue ? <Badge tone="red">Trễ hạn</Badge> : <Badge tone="blue">Chờ đăng</Badge>}</p>
                  <p className="text-[13.5px] text-[#5C6274]">{kol?.name}, {PLATFORM_NAMES[post.platform]}. {post.url ? `Đăng ${dayText(post.postedAt)}.` : post.deadline ? `Hạn đăng ${dayText(post.deadline)}.` : 'Chưa đặt hạn đăng.'} {last && `Số liệu ngày ${dayText(last.date)}.`}</p>
                </div>
                {post.url && (
                  <Numbers className="grid-cols-2 sm:grid-cols-4 lg:grid-cols-7" items={[
                    ['Lượt xem', count(post.result.views)], ['Thích', count(post.result.likes)], ['Bình luận', count(post.result.comments)], ['Chia sẻ', count(post.result.shares)],
                    ['Tỷ lệ tương tác', percent(post.result.engagementPct)], ['Bấm link', count(post.result.clicks)], ['Đơn', count(post.result.orders)],
                  ]} />
                )}
                {!kol?.partnerCode && <p className="text-[14px] text-[#7A3E06]">Chưa có link mua: hãy gắn mã tiếp thị trong hồ sơ của {kol?.name}.</p>}
                {kol?.partnerCode && !kol.linkActive && <p className="text-[14px] text-[#7A3E06]">Mã tiếp thị của {kol.name} đang tạm dừng nên link mua chưa tính đơn.</p>}
                <div className="flex flex-wrap gap-2">
                  {post.url ? <Button onClick={() => open({ kind: 'stats', post })}>Nhập số liệu</Button> : <Button onClick={() => open({ kind: 'post', campaign, post })}>Thêm link bài đăng</Button>}
                  {kol?.partnerCode && <Button onClick={() => copy(post)}><Copy className="h-4 w-4" /> Sao chép link mua</Button>}
                  {post.url && <a href={post.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 px-2 text-[14.5px] font-semibold text-[#2F45C5] hover:underline lg:min-h-10"><ExternalLink className="h-4 w-4" /> Xem bài</a>}
                  {post.url && <Button tone="quiet" onClick={() => open({ kind: 'post', campaign, post })} aria-label={`Sửa bài ${post.title}`}>Sửa</Button>}
                  <Button tone="quiet" onClick={() => ask(`Xóa bài “${post.title}”?`, 'Số liệu đã nhập của bài bị xóa. Đơn qua link vẫn giữ nhưng không còn tính vào chiến dịch.', () => api.deleteKolPost(post.id), 'Đã xóa bài đăng.')} aria-label={`Xóa bài ${post.title}`}>Xóa</Button>
                </div>
              </li>
            );
          })}
        </ul>
      </Panel>
    </div>
  );
}

function Ranking({ data, open }: ScreenProps) {
  if (!data.kols.length) return <EmptyState title="Chưa có KOL nào để xếp hạng" action={<Button tone="primary" onClick={() => open({ kind: 'kol' })}>Thêm KOL</Button>} />;
  return (
    <>
      <p className="max-w-[75ch] text-[14.5px] text-[#5C6274]">Gộp mọi chiến dịch đã có bài đăng. KOL bán được đủ bù giá vốn và chi phí đứng trước, sau đó xếp theo doanh thu trên mỗi đồng chi. Bài mới đăng được chờ 7 ngày, bằng thời gian link còn tính đơn.</p>
      <ol className="space-y-3">
        {data.kols.map((kol, index) => (
          <li key={kol.id} className="rounded-xl border border-[#E1E4EC] bg-white p-4 sm:p-5">
            <div className="mb-3 flex items-start gap-3">
              <span className="price-num flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EEF0F4] text-[14.5px] font-bold">{kol.verdict === 'no_data' ? '–' : index + 1}</span>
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
    </>
  );
}

function Profiles({ data, open, ask }: ScreenProps) {
  if (!data.kols.length) return <EmptyState title="Chưa có hồ sơ KOL" action={<Button tone="primary" onClick={() => open({ kind: 'kol' })}>Thêm KOL</Button>} />;
  return (
    <ul className="divide-y divide-[#E6E8EF] rounded-xl border border-[#E1E4EC] bg-white">
      {[...data.kols].sort((a, b) => a.name.localeCompare(b.name, 'vi')).map((kol) => (
        <li key={kol.id} className="flex flex-col gap-3 p-4 text-[14.5px] lg:flex-row lg:items-center">
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2"><strong>{kol.name}</strong>{!kol.partnerCode && <Badge tone="amber">Chưa gắn mã tiếp thị</Badge>}{kol.partnerCode && !kol.linkActive && <Badge tone="amber">Mã đang tạm dừng</Badge>}</p>
            <p className="price-num text-[#5C6274]">{kol.channelUrl ? <a href={kol.channelUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#2F45C5] hover:underline">{PLATFORM_NAMES[kol.platform]}</a> : PLATFORM_NAMES[kol.platform]}, {count(kol.followers)} người theo dõi{kol.partnerCode && `, mã ${kol.partnerCode}`}</p>
            {(kol.contact || kol.note) && <p className="break-words text-[#5C6274]">{[kol.contact, kol.note].filter(Boolean).join('. ')}</p>}
          </div>
          <p className="price-num text-[#5C6274] lg:w-[190px]">{kol.campaigns} chiến dịch, {kol.posted} bài đã đăng</p>
          <div className="flex gap-2"><Button onClick={() => open({ kind: 'kol', kol })} aria-label={`Sửa hồ sơ ${kol.name}`}>Sửa</Button>
            <Button onClick={() => ask(`Xóa hồ sơ ${kol.name}?`, 'Chỉ xóa được khi KOL không nằm trong chiến dịch nào. Tài khoản tiếp thị liên kết vẫn giữ.', () => api.deleteKolProfile(kol.id), 'Đã xóa hồ sơ.')} aria-label={`Xóa hồ sơ ${kol.name}`}>Xóa</Button></div>
        </li>
      ))}
    </ul>
  );
}

const TABS = { '': CampaignList, 'xep-hang': Ranking, 'ho-so': Profiles };
type Tab = keyof typeof TABS;

export function AdminKolTab({ products, view, notify, onChange }: { products: Product[]; view: string; notify: Notify; onChange: () => void }) {
  const [data, setData] = useState<AdminKolView | null>(null);
  const [failed, setFailed] = useState(false);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [syncing, setSyncing] = useState(false);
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

  const screen: ScreenProps = { data, products, open: setDialog, ask, notify };
  const campaign = data.campaigns.find((entry) => entry.id === view);
  const tab: Tab = view in TABS ? view as Tab : '';
  const Screen = TABS[tab];
  const close = () => setDialog(null);
  return (
    <>
      {campaign ? <CampaignDetail campaign={campaign} {...screen} /> : (
        <div className="space-y-4">
          <PageHead title="Chiến dịch KOL" hint={`Theo dõi bài đăng, chi phí và đơn hàng mà KOL mang về. ${data.youtubeReady ? 'YouTube lấy số liệu bằng nút bên cạnh, các kênh khác nhập tay.' : 'Số liệu đang nhập tay. Thêm khóa YOUTUBE_API_KEY để lấy số liệu YouTube bằng một nút.'}`}>
            {data.youtubeReady && <Button busy={syncing} onClick={sync}>Lấy số liệu YouTube</Button>}
            <Button onClick={() => setDialog({ kind: 'kol' })}>Thêm KOL</Button>
            <Button tone="primary" onClick={() => setDialog({ kind: 'campaign' })}>Tạo chiến dịch</Button>
          </PageHead>
          <FilterTabs label="Mục" value={tab} onChange={(key) => navigate(key ? `/admin/kol/${key}` : '/admin/kol')} options={[
            { key: '', label: 'Chiến dịch', count: data.campaigns.length }, { key: 'xep-hang', label: 'Xếp hạng KOL' }, { key: 'ho-so', label: 'Hồ sơ KOL', count: data.kols.length },
          ]} />
          <Screen {...screen} />
        </div>
      )}
      {dialog?.kind === 'kol' && <KolForm kol={dialog.kol} view={data} save={save} onClose={close} />}
      {dialog?.kind === 'campaign' && <CampaignForm campaign={dialog.campaign} products={products} today={data.today} save={save} onClose={close} />}
      {dialog?.kind === 'member' && <MemberForm campaign={dialog.campaign} kolId={dialog.kolId} view={data} save={save} onClose={close} />}
      {dialog?.kind === 'post' && <PostForm campaign={dialog.campaign} post={dialog.post} view={data} products={products} save={save} onClose={close} />}
      {dialog?.kind === 'stats' && <StatsForm post={data.posts.find((post) => post.id === dialog.post.id) || dialog.post} today={data.today} save={save} onClose={close} />}
      {confirm && <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} notify={notify} />}
    </>
  );
}
