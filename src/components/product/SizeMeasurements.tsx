import type { Product, SizeChartRow } from '../../types';

const dimensions: Array<{ key: keyof SizeChartRow; vi: string; en: string }> = [
  { key: 'chest', vi: 'Ngực', en: 'Chest' },
  { key: 'waist', vi: 'Eo', en: 'Waist' },
  { key: 'hip', vi: 'Hông', en: 'Hip' },
  { key: 'length', vi: 'Dài', en: 'Length' },
  { key: 'shoulder', vi: 'Vai', en: 'Shoulder' },
  { key: 'footCm', vi: 'Dài bàn chân', en: 'Foot length' },
];

export function SizeMeasurements({ product, vi = true }: { product: Product; vi?: boolean }) {
  const rows = product.sizeChart || [];
  const model = product.description.match(/mẫu cao[^•.]+/i)?.[0];
  const columns = dimensions.filter(({ key }) => rows.some((row) => row[key]));
  const height = rows.some((row) => row.minHeight && row.maxHeight);
  const weight = rows.some((row) => row.minWeight && row.maxWeight);
  return (
    <div className="min-w-0 space-y-1 text-sm text-[#596070]">
      {product.fitLabel && <p><strong>{vi ? 'Phom dáng' : 'Fit'}</strong> {product.fitLabel}</p>}
      {model && <p>{model}</p>}
      {rows.length > 0 && (
        <details>
          <summary className="cursor-pointer font-semibold underline underline-offset-2">
            {vi ? 'Bảng số đo' : 'Size chart'}
          </summary>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full whitespace-nowrap text-left text-xs">
              <thead><tr className="border-b border-[#E4E7F1]">
                <th scope="col" className="px-2 py-2">Size</th>
                {height && <th scope="col" className="px-2 py-2">{vi ? 'Cao (cm)' : 'Height (cm)'}</th>}
                {weight && <th scope="col" className="px-2 py-2">{vi ? 'Nặng (kg)' : 'Weight (kg)'}</th>}
                {columns.map((column) => (
                  <th scope="col" key={column.key} className="px-2 py-2">{vi ? column.vi : column.en} (cm)</th>
                ))}
              </tr></thead>
              <tbody className="divide-y divide-[#E4E7F1]">
                {rows.map((row) => (
                  <tr key={row.size}>
                    <th scope="row" className="px-2 py-2">{row.size}</th>
                    {height && <td className="px-2 py-2">{row.minHeight && row.maxHeight ? [row.minHeight, row.maxHeight].join('–') : '–'}</td>}
                    {weight && <td className="px-2 py-2">{row.minWeight && row.maxWeight ? [row.minWeight, row.maxWeight].join('–') : '–'}</td>}
                    {columns.map(({ key }) => <td key={key} className="px-2 py-2">{row[key] || '–'}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </div>
  );
}
