import { Link } from 'react-router-dom';
import type { MegaKey, MegaLink, MegaMenu } from './menuData';
import { Cast, painted, SETS } from './photoSets';

const MENU_SET = { nam: SETS.menMenu, nu: SETS.womenMenu, phukien: SETS.accessoriesMenu };

interface Props {
  menuKey: MegaKey;
  menu: MegaMenu;
  vi: boolean;
  onPick: () => void;
}

let photosRequested = false;
/** Fetches the photos of the three menus before the first one opens, so nobody pops into an open menu. */
export function preloadMenuPhotos() {
  if (photosRequested) return;
  photosRequested = true;
  for (const { src } of Object.values(MENU_SET).flatMap((set) => set.people)) new Image().src = src;
}

const byOccasion = (vi: boolean) => (vi ? 'Chọn theo dịp' : 'By occasion');

function Column({ title, to, links, onPick }: { title: string; to?: string; links: MegaLink[]; onPick: () => void }) {
  return (
    <div>
      <p className="font-heading text-[17px] font-extrabold">
        {to ? (
          <Link to={to} onClick={onPick} className="flex min-h-[36px] items-center decoration-2 underline-offset-4 hover:underline">
            {title}
          </Link>
        ) : (
          <span className="flex min-h-[36px] items-center">{title}</span>
        )}
      </p>
      <ul>
        {links.map((link) => (
          <li key={link.label}>
            <Link to={link.to} onClick={onPick} className="flex min-h-[34px] items-center text-[15px] font-medium decoration-2 underline-offset-4 hover:underline">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A department menu is a photo set too: links on the wall, quick links on the floor, someone wearing the clothes on the right. */
export function MegaMenuPanel({ menuKey, menu, vi, onPick }: Props) {
  const set = MENU_SET[menuKey];
  return (
    <div className="@container relative isolate overflow-hidden text-[#141722]" style={{ background: set.wall }}>
      <div className="relative mx-auto max-w-[1440px] px-8">
        <Cast people={set.people} />
        <div className="relative flex h-[clamp(392px,28cqw,420px)] flex-col">
          <Link to={menu.all.to} onClick={onPick} className="mt-6 w-fit text-[clamp(34px,3.7cqw,56px)] uppercase leading-[1.1]" style={painted(set)}>
            {menu.all.label}
          </Link>
          <div className="mt-3 grid w-[67%] grid-cols-4 gap-x-4">
            {menu.columns.map((col) => (
              <Column key={col.title} title={col.title} to={col.to} links={col.links} onPick={onPick} />
            ))}
            <Column title={byOccasion(vi)} links={menu.occasions} onPick={onPick} />
          </div>
          <ul className="absolute bottom-0 left-0 flex h-[16%] items-center gap-8 text-white">
            {menu.quick.map((link) => (
              <li key={link.label}>
                <Link to={link.to} onClick={onPick} className="flex min-h-[40px] items-center text-[15px] font-bold decoration-2 underline-offset-4 hover:underline">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

/** The same menu on a phone: the set as a strip with the title on its wall, then the links. */
export function MegaMenuDrawer({ menuKey, menu, vi, onPick }: Props) {
  const set = MENU_SET[menuKey];
  return (
    <div className="-mx-3 -mb-3 mt-3 text-[#141722]">
      <Link to={menu.all.to} onClick={onPick} className="@container relative isolate block h-[132px] overflow-hidden" style={{ background: set.wall }}>
        <span className="absolute left-3 top-3 w-[62%] text-balance text-[8.6cqw] uppercase leading-[1.1]" style={painted(set)}>
          {menu.all.label}
        </span>
        <Cast people={set.people} />
      </Link>
      <ul className="grid grid-cols-2 gap-x-4 px-3 pt-1">
        {menu.quick.map((link) => (
          <li key={link.label}>
            <Link to={link.to} onClick={onPick} className="flex min-h-[44px] items-center text-[14px] font-bold" style={{ color: set.paint }}>
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
      {[...menu.columns, { title: byOccasion(vi), to: '', links: menu.occasions }].map((col) => (
        <div key={col.title} className="mx-3 border-t border-[#E4E7F1] pb-1 pt-2">
          {col.to ? (
            <Link to={col.to} onClick={onPick} className="flex min-h-[44px] items-center font-heading text-[15.5px] font-extrabold">
              {col.title}
            </Link>
          ) : (
            <p className="flex min-h-[44px] items-center font-heading text-[15.5px] font-extrabold">{col.title}</p>
          )}
          <ul className="grid grid-cols-2 gap-x-4">
            {col.links.map((link) => (
              <li key={link.label}>
                <Link to={link.to} onClick={onPick} className="flex min-h-[44px] items-center text-[14.5px] font-medium text-[#4B5163]">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
