import EmptyState from "./EmptyState.jsx";

export default function DataTable({ columns, rows, rowKey = "id", emptyTitle = "No records found" }) {
    if (!rows?.length) {
        return <EmptyState title={emptyTitle} description="There are no records to display." />;
    }
    return (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[640px] divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>{columns.map((column) => <th key={column.key} scope="col" className="px-4 py-3 font-semibold">{column.label}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                    {rows.map((row, index) => (
                        <tr key={row[rowKey] ?? index} className="hover:bg-slate-50">
                            {columns.map((column) => <td key={column.key} className="px-4 py-3 text-slate-700">{column.render ? column.render(row) : row[column.key] ?? "—"}</td>)}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
