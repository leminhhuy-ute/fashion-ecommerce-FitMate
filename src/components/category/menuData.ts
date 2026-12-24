export type MegaKey = 'nam' | 'nu' | 'phukien';

export interface MegaLink {
  label: string;
  to: string;
}

export interface MegaColumn {
  title: string;
  to: string;
  links: MegaLink[];
}

export interface MegaMenu {
  label: string;
  all: MegaLink;
  quick: MegaLink[];
  occasions: MegaLink[];
  columns: MegaColumn[];
}

/** What the three department menus link to, on computers and on phones. */
export function getMegaMenus(vi: boolean): Record<MegaKey, MegaMenu> {
  return {
    nam: {
      label: vi ? 'NAM' : 'MEN',
      all: { label: vi ? 'Tất cả đồ nam' : 'All menswear', to: '/shop?gender=nam' },
      quick: [
        { label: vi ? 'Bán chạy nhất' : 'Best sellers', to: '/shop?gender=nam&sort=bestseller' },
        { label: vi ? 'Có video thực tế' : 'With videos', to: '/shop?gender=nam&hasVideo=true' },
        { label: vi ? 'Đang giảm giá' : 'On sale', to: '/shop?gender=nam&promo=true' },
      ],
      occasions: [
        { label: vi ? 'Đi học' : 'Campus', to: '/shop?gender=nam&occasion=di-hoc' },
        { label: vi ? 'Đi làm' : 'Work', to: '/shop?gender=nam&occasion=di-lam' },
        { label: vi ? 'Đi chơi' : 'Weekend', to: '/shop?gender=nam&occasion=di-choi' },
        { label: vi ? 'Hẹn hò' : 'Date night', to: '/shop?gender=nam&occasion=hen-ho' },
      ],
      columns: [
        {
          title: vi ? 'Áo nam' : 'Men’s tops',
          to: '/shop?gender=nam&category=top',
          links: [
            { label: vi ? 'Áo thun' : 'T-shirts', to: '/shop?gender=nam&category=top&sub=Áo thun' },
            { label: vi ? 'Áo polo' : 'Polos', to: '/shop?gender=nam&category=top&sub=Áo polo' },
            { label: vi ? 'Áo sơ mi' : 'Shirts', to: '/shop?gender=nam&category=top&sub=Áo sơ mi' },
            { label: vi ? 'Áo khoác, hoodie' : 'Jackets, hoodies', to: '/shop?gender=nam&category=outerwear' },
          ],
        },
        {
          title: vi ? 'Quần nam' : 'Men’s bottoms',
          to: '/shop?gender=nam&category=bottom',
          links: [
            { label: vi ? 'Quần jeans' : 'Jeans', to: '/shop?gender=nam&category=bottom&sub=Quần jeans' },
            { label: vi ? 'Quần âu' : 'Dress trousers', to: '/shop?gender=nam&category=bottom&sub=Quần âu' },
            { label: vi ? 'Quần dài, jogger' : 'Long pants, joggers', to: '/shop?gender=nam&category=bottom&sub=Quần dài' },
            { label: vi ? 'Quần short' : 'Shorts', to: '/shop?gender=nam&category=bottom&sub=Quần short' },
          ],
        },
        {
          title: vi ? 'Phụ kiện nam' : 'Men’s accessories',
          to: '/shop?gender=nam&category=accessory',
          links: [
            { label: vi ? 'Giày sneaker' : 'Sneakers', to: '/shop?gender=nam&category=footwear' },
            { label: vi ? 'Balo' : 'Backpacks', to: '/shop?gender=nam&category=accessory&sub=Balo' },
            { label: vi ? 'Mũ lưỡi trai' : 'Caps', to: '/shop?gender=nam&category=accessory&sub=Mũ lưỡi trai' },
            { label: vi ? 'Túi đeo chéo' : 'Crossbody bags', to: '/shop?gender=nam&category=accessory&sub=Túi đeo chéo' },
          ],
        },
      ],
    },
    nu: {
      label: vi ? 'NỮ' : 'WOMEN',
      all: { label: vi ? 'Tất cả đồ nữ' : 'All womenswear', to: '/shop?gender=nu' },
      quick: [
        { label: vi ? 'Bán chạy nhất' : 'Best sellers', to: '/shop?gender=nu&sort=bestseller' },
        { label: vi ? 'Có video thực tế' : 'With videos', to: '/shop?gender=nu&hasVideo=true' },
        { label: vi ? 'Đang giảm giá' : 'On sale', to: '/shop?gender=nu&promo=true' },
      ],
      occasions: [
        { label: vi ? 'Đi học' : 'Campus', to: '/shop?gender=nu&occasion=di-hoc' },
        { label: vi ? 'Đi làm' : 'Work', to: '/shop?gender=nu&occasion=di-lam' },
        { label: vi ? 'Đi chơi' : 'Weekend', to: '/shop?gender=nu&occasion=di-choi' },
        { label: vi ? 'Hẹn hò' : 'Date night', to: '/shop?gender=nu&occasion=hen-ho' },
      ],
      columns: [
        {
          title: vi ? 'Áo nữ' : 'Women’s tops',
          to: '/shop?gender=nu&category=top',
          links: [
            { label: vi ? 'Áo kiểu' : 'Tops', to: '/shop?gender=nu&category=top&sub=Áo kiểu' },
            { label: vi ? 'Áo sơ mi' : 'Shirts, blouses', to: '/shop?gender=nu&category=top&sub=Áo sơ mi' },
            { label: vi ? 'Áo thun' : 'T-shirts', to: '/shop?gender=nu&category=top&sub=Áo thun' },
            { label: vi ? 'Áo khoác, cardigan' : 'Jackets, cardigans', to: '/shop?gender=nu&category=outerwear' },
          ],
        },
        {
          title: vi ? 'Quần nữ' : 'Women’s bottoms',
          to: '/shop?gender=nu&category=bottom',
          links: [
            { label: vi ? 'Quần jeans' : 'Jeans', to: '/shop?gender=nu&category=bottom&sub=Quần jeans' },
            { label: vi ? 'Quần âu' : 'Dress trousers', to: '/shop?gender=nu&category=bottom&sub=Quần âu' },
            { label: vi ? 'Quần dài, capri' : 'Long pants, capri', to: '/shop?gender=nu&category=bottom&sub=Quần dài' },
            { label: vi ? 'Quần short' : 'Shorts', to: '/shop?gender=nu&category=bottom&sub=Quần short' },
          ],
        },
        {
          title: vi ? 'Phụ kiện nữ' : 'Women’s accessories',
          to: '/shop?gender=nu&category=accessory',
          links: [
            { label: vi ? 'Giày sneaker' : 'Sneakers', to: '/shop?gender=nu&category=footwear' },
            { label: vi ? 'Túi đeo chéo' : 'Crossbody bags', to: '/shop?gender=nu&category=accessory&sub=Túi đeo chéo' },
            { label: vi ? 'Balo' : 'Backpacks', to: '/shop?gender=nu&category=accessory&sub=Balo' },
            { label: vi ? 'Mũ lưỡi trai' : 'Caps', to: '/shop?gender=nu&category=accessory&sub=Mũ lưỡi trai' },
          ],
        },
      ],
    },
    phukien: {
      label: vi ? 'PHỤ KIỆN' : 'ACCESSORIES',
      all: { label: vi ? 'Tất cả phụ kiện' : 'All accessories', to: '/shop?category=accessory' },
      quick: [
        { label: vi ? 'Bán chạy nhất' : 'Best sellers', to: '/shop?category=accessory&sort=bestseller' },
        { label: vi ? 'Đang giảm giá' : 'On sale', to: '/shop?category=accessory&promo=true' },
      ],
      occasions: [
        { label: vi ? 'Đi học' : 'Campus', to: '/shop?category=accessory&occasion=di-hoc' },
        { label: vi ? 'Đi làm' : 'Work', to: '/shop?category=accessory&occasion=di-lam' },
        { label: vi ? 'Đi chơi' : 'Weekend', to: '/shop?category=accessory&occasion=di-choi' },
        { label: vi ? 'Hẹn hò' : 'Date night', to: '/shop?category=accessory&occasion=hen-ho' },
      ],
      columns: [
        {
          title: vi ? 'Giày' : 'Shoes',
          to: '/shop?category=footwear',
          links: [
            { label: vi ? 'Sneaker nam' : 'Men’s sneakers', to: '/shop?gender=nam&category=footwear' },
            { label: vi ? 'Sneaker nữ' : 'Women’s sneakers', to: '/shop?gender=nu&category=footwear' },
          ],
        },
        {
          title: vi ? 'Balo và túi' : 'Backpacks and bags',
          to: '/shop?category=accessory&sub=Balo',
          links: [
            { label: vi ? 'Balo' : 'Backpacks', to: '/shop?category=accessory&sub=Balo' },
            { label: vi ? 'Túi đeo chéo' : 'Crossbody bags', to: '/shop?category=accessory&sub=Túi đeo chéo' },
          ],
        },
        {
          title: vi ? 'Mũ lưỡi trai' : 'Caps',
          to: '/shop?category=accessory&sub=Mũ lưỡi trai',
          links: [
            { label: vi ? 'Mũ nam' : 'Men’s caps', to: '/shop?gender=nam&category=accessory&sub=Mũ lưỡi trai' },
            { label: vi ? 'Mũ nữ' : 'Women’s caps', to: '/shop?gender=nu&category=accessory&sub=Mũ lưỡi trai' },
          ],
        },
      ],
    },
  };
}
