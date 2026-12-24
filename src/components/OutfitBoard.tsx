import { Link } from 'react-router-dom';
import type { Product } from '../types';
import { productCutout } from './home/homeArt';

export interface OutfitPiece {
  id: string;
  name: string;
  image: string;
  /** Pieces from the shopper's own closet have no product page */
  owned?: boolean;
}

const BACKDROPS = ['#C5D5FF', '#FFC4D3', '#A9E5CF', '#FFE27A'];

/** The whole outfit in one picture: every piece without its backdrop, side by side on one color. */
export function OutfitBoard({ pieces, products, turn }: { pieces: OutfitPiece[]; products: Product[]; turn: number }) {
  return (
    <div
      className={`grid h-full min-h-[300px] content-center items-center gap-2 p-4 sm:min-h-[380px] ${
        pieces.length === 2 ? 'grid-cols-[1.25fr_1fr]' : pieces.length > 2 ? 'grid-cols-2' : 'grid-cols-1'
      }`}
      style={{ background: BACKDROPS[turn % BACKDROPS.length] }}
    >
      {pieces.map((piece, i) => {
        const product = piece.owned ? undefined : products.find((p) => p.id === piece.id);
        const pictured = products.find((p) => p.image === piece.image);
        const plain = pictured ? productCutout(pictured) : null;
        const picture = (
          <img
            src={plain ?? piece.image}
            alt={piece.name}
            loading="lazy"
            className={`mx-auto w-full object-contain ${pieces.length > 2 ? 'h-[150px] sm:h-[210px]' : 'h-[250px] sm:h-[400px]'} ${
              plain ? 'transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none' : 'rounded-xl'
            }`}
          />
        );
        const wide = pieces.length === 3 && i === 0 ? 'col-span-2' : '';
        return product ? (
          <Link key={piece.id} to={`/product/${piece.id}`} className={`group block min-w-0 ${wide}`}>
            {picture}
          </Link>
        ) : (
          <div key={piece.id} className={`min-w-0 ${wide}`}>
            {picture}
          </div>
        );
      })}
    </div>
  );
}
