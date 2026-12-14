import type { ChartPoint } from './scale';

export function DataTable({ points, valueHeader, xHeader }: { points: ChartPoint[]; valueHeader: string; xHeader: string }) {
  return (
    <table className="mt-2 w-full text-sm">
      <thead>
        <tr className="text-left"><th className="py-1 font-medium">{xHeader}</th><th className="py-1 font-medium">{valueHeader}</th></tr>
      </thead>
      <tbody>
        {points.map((p, i) => (
          <tr key={i} className="border-t border-slate-200 dark:border-slate-800">
            <td className="py-1">{p.label}</td>
            <td className="py-1">{p.value.toLocaleString('en-GB')}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
