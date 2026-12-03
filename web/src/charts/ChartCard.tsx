import type { ReactNode } from "react";
import { Table2 } from "lucide-react";

import { Card } from "@/components/ui";

/** Title + controls + chart + an optional "view as table" fallback, so the
 *  data never depends on seeing color or hovering. */
export function ChartCard({
    title,
    subtitle,
    actions,
    table,
    children,
    className,
}: {
    title: string;
    subtitle?: ReactNode;
    actions?: ReactNode;
    table?: ReactNode;
    children: ReactNode;
    className?: string;
}) {
    return (
        <Card className={className}>
            {/* Grid, not flex-wrap: the controls keep their own column, so a
                subtitle that changes length re-flows its text instead of
                bumping the buttons to another line. On phones the controls
                always sit under the text. */}
            <header className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
                <div className="min-w-0">
                    <h2 className="text-lg font-semibold tracking-tight">
                        {title}
                    </h2>
                    {subtitle && (
                        <p className="text-ink-3 mt-0.5 text-sm">{subtitle}</p>
                    )}
                </div>
                {actions && (
                    <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                        {actions}
                    </div>
                )}
            </header>
            {children}
            {table && (
                <details className="group mt-4">
                    <summary className="text-ink-3 hover:bg-raised hover:text-ink inline-flex cursor-pointer list-none items-center gap-2 rounded-md px-2 py-1 text-xs font-medium">
                        <Table2 className="size-4" aria-hidden />
                        <span className="group-open:hidden">View as table</span>
                        <span className="hidden group-open:inline">
                            Hide table
                        </span>
                    </summary>
                    <div className="ring-line mt-3 max-h-80 overflow-auto rounded-xl ring-1">
                        {table}
                    </div>
                </details>
            )}
        </Card>
    );
}

export function DataTable({
    head,
    rows,
}: {
    head: string[];
    rows: ReactNode[][];
}) {
    return (
        <table className="tnum w-full text-left text-sm">
            <thead className="bg-raised text-ink-2 sticky top-0 text-xs">
                <tr>
                    {head.map((h, i) => (
                        <th
                            key={h}
                            scope="col"
                            className={
                                i === 0
                                    ? "px-3 py-2 font-medium"
                                    : "px-3 py-2 text-right font-medium"
                            }
                        >
                            {h}
                        </th>
                    ))}
                </tr>
            </thead>
            <tbody>
                {rows.map((r, i) => (
                    <tr key={i} className="border-line border-t">
                        {r.map((c, j) => (
                            <td
                                key={j}
                                className={
                                    j === 0
                                        ? "px-3 py-2"
                                        : "px-3 py-2 text-right"
                                }
                            >
                                {c}
                            </td>
                        ))}
                    </tr>
                ))}
            </tbody>
        </table>
    );
}
