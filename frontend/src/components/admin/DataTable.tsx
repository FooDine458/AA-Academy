"use client";

import { flexRender, type RowData } from "@tanstack/react-table";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsUpDownIcon,
  DownloadIcon,
  SearchIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, type ReactNode } from "react";

import { Button } from "@/components/ui/button";

import { buildCsv, downloadCsv, type CsvValue } from "./csv";
import { adminTable, type AdminColumnDef } from "./table";

export type CsvColumn<TData> = {
  header: string;
  value: (row: TData) => CsvValue;
};

export type DataTableProps<TData extends RowData> = {
  data: TData[];
  columns: AdminColumnDef<TData>[];
  /** Accessible table caption; hidden visually. */
  caption?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  exportFilename?: string;
  /** Columns used for CSV export. When omitted, accessor columns are exported with their headers. */
  csvColumns?: CsvColumn<TData>[];
  /** Extra filter controls shown beside the search box (e.g. course or status selects). */
  toolbar?: ReactNode;
  initialPageSize?: number;
  pageSizeOptions?: number[];
  isLoading?: boolean;
  getRowId?: (row: TData, index: number) => string;
  /** Starting search text, e.g. read from the URL query. */
  initialSearch?: string;
  /** Called on every search change, e.g. to keep the search in the URL. */
  onSearchChange?: (value: string) => void;
};

function headerText(header: unknown, fallback: string) {
  return typeof header === "string" ? header : fallback;
}

function cellToCsvValue(value: unknown): CsvValue {
  if (value === null || value === undefined) return "";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  return "";
}

// T5.1: reusable admin table. Sorting by column header, search across columns, page controls
// and CSV export of every matching row (not just the current page).
export function DataTable<TData extends RowData>({
  data,
  columns,
  caption,
  searchPlaceholder,
  emptyMessage,
  exportFilename = "export.csv",
  csvColumns,
  toolbar,
  initialPageSize = 10,
  pageSizeOptions = [10, 25, 50],
  isLoading = false,
  getRowId,
  initialSearch = "",
  onSearchChange,
}: DataTableProps<TData>) {
  const t = useTranslations("Admin.table");
  const searchId = useId();

  const table = adminTable.useAppTable<TData>({
    data,
    columns,
    getRowId,
    globalFilterFn: "includesString",
    initialState: {
      globalFilter: initialSearch,
      pagination: { pageIndex: 0, pageSize: initialPageSize },
    },
  });

  const rows = table.getRowModel().rows;
  const matchingRows = table.getPrePaginatedRowModel().rows;
  const matchingCount = matchingRows.length;
  const pagination = table.state.pagination;
  const search = (table.state.globalFilter ?? "") as string;
  const pageCount = Math.max(1, table.getPageCount());
  const pageIndex = pagination.pageIndex + 1;
  const from = matchingCount === 0 ? 0 : pagination.pageIndex * pagination.pageSize + 1;
  const to = Math.min(matchingCount, pagination.pageIndex * pagination.pageSize + rows.length);
  const leafColumns = table.getAllLeafColumns();
  const columnCount = Math.max(
    1,
    table.getHeaderGroups()[0]?.headers.filter((header) => !header.isPlaceholder).length ?? 1,
  );

  function handleSearch(value: string) {
    table.setGlobalFilter(value);
    table.setPageIndex(0);
    onSearchChange?.(value);
  }

  function handlePageSize(value: number) {
    table.setPageSize(value);
    table.setPageIndex(0);
  }

  function handleExport() {
    let headers: string[];
    let body: CsvValue[][];

    if (csvColumns?.length) {
      headers = csvColumns.map((column) => column.header);
      body = matchingRows.map((row) => csvColumns.map((column) => column.value(row.original)));
    } else {
      const exportable = leafColumns.filter(
        (column) =>
          column.columnDef.header !== undefined &&
          ("accessorKey" in column.columnDef || "accessorFn" in column.columnDef),
      );
      headers = exportable.map((column) => headerText(column.columnDef.header, column.id));
      body = matchingRows.map((row) =>
        exportable.map((column) => cellToCsvValue(row.getValue(column.id))),
      );
    }

    downloadCsv(exportFilename, buildCsv(headers, body));
  }

  const sizes = pageSizeOptions.includes(pagination.pageSize)
    ? pageSizeOptions
    : [...pageSizeOptions, pagination.pageSize].sort((a, b) => a - b);

  return (
    <div className="rounded-2xl border border-admin-border bg-white">
      <div className="flex flex-col gap-3 px-4 pt-4 pb-2 md:flex-row md:items-center md:justify-between md:px-6 md:pt-5">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          {toolbar}
          <div className="relative">
            <label htmlFor={searchId} className="sr-only">
              {t("searchLabel")}
            </label>
            <SearchIcon
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-admin-muted"
            />
            <input
              id={searchId}
              type="search"
              value={search}
              onChange={(event) => handleSearch(event.target.value)}
              placeholder={searchPlaceholder ?? t("search")}
              className="h-11 w-full rounded-xl border border-admin-border bg-white pr-4 pl-10 text-[13px] text-admin-ink outline-none placeholder:text-admin-muted focus-visible:border-admin-ink/40 focus-visible:ring-3 focus-visible:ring-admin-ink/10 md:w-72"
            />
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleExport}
          disabled={matchingCount === 0 || isLoading}
          className="h-11 rounded-xl border-admin-border bg-white px-4 text-[13px] font-semibold text-admin-ink shadow-none hover:border-[#d6d1c9] hover:bg-admin-soft focus-visible:ring-admin-ink/20"
        >
          <DownloadIcon aria-hidden="true" />
          {t("export")}
        </Button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-left text-[13px]">
          <caption className="sr-only">{caption ?? t("caption")}</caption>
          <thead className="border-b border-admin-border text-[10px] font-bold tracking-[0.09em] text-[#8d8a84] uppercase">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  const sorted = header.column.getIsSorted();
                  const canSort = header.column.getCanSort();
                  const ariaSort =
                    sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined;
                  return (
                    <th
                      key={header.id}
                      scope="col"
                      aria-sort={ariaSort}
                      className="px-4 py-3 font-bold tracking-[0.09em] whitespace-nowrap first:pl-6 last:pr-6"
                    >
                      {header.isPlaceholder ? null : canSort ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-md outline-none hover:text-admin-ink focus-visible:ring-3 focus-visible:ring-admin-ink/20"
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          {sorted === "asc" ? (
                            <ArrowUpIcon aria-hidden="true" className="size-3.5 text-admin-ink" />
                          ) : sorted === "desc" ? (
                            <ArrowDownIcon
                              aria-hidden="true"
                              className="size-3.5 text-admin-ink"
                            />
                          ) : (
                            <ChevronsUpDownIcon
                              aria-hidden="true"
                              className="size-3.5 opacity-40"
                            />
                          )}
                        </button>
                      ) : (
                        flexRender(header.column.columnDef.header, header.getContext())
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 4 }).map((_, index) => (
                <tr key={index} className="border-b border-[#f3f1ec] last:border-0">
                  {Array.from({ length: columnCount }).map((__, cellIndex) => (
                    <td key={cellIndex} className="px-4 py-4 first:pl-6 last:pr-6">
                      <span className="block h-4 w-full max-w-40 animate-pulse rounded bg-[#f0eee9]" />
                    </td>
                  ))}
                </tr>
              ))
            ) : rows.length === 0 ? (
              <tr>
                <td
                  colSpan={columnCount}
                  className="px-6 py-12 text-center text-sm text-admin-muted"
                >
                  {data.length === 0 ? (emptyMessage ?? t("empty")) : t("noResults")}
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr
                  key={row.id}
                  className="border-b border-[#f3f1ec] transition-colors last:border-0 hover:bg-[#faf9f7]"
                >
                  {row.getAllCells().map((cell) => (
                    <td key={cell.id} className="px-4 py-3.5 align-middle first:pl-6 last:pr-6">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {isLoading ? (
        <p role="status" className="sr-only">
          {t("loading")}
        </p>
      ) : null}

      {matchingCount > 0 && !isLoading ? (
        <div className="flex flex-col gap-3 px-4 pt-3 pb-4 text-[12px] text-admin-muted sm:flex-row sm:items-center sm:justify-between md:px-6 md:pb-5">
          <p>{t("range", { from, to, total: matchingCount })}</p>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2">
              <span>{t("rowsPerPage")}</span>
              <select
                value={pagination.pageSize}
                onChange={(event) => handlePageSize(Number(event.target.value))}
                className="h-9 rounded-lg border border-admin-border bg-white px-2 text-[12px] text-admin-ink outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/20"
              >
                {sizes.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                onClick={() => table.previousPage()}
                disabled={!table.getCanPreviousPage()}
                aria-label={t("previous")}
                className="rounded-lg border-admin-border bg-white text-admin-ink shadow-none hover:bg-admin-soft"
              >
                <ChevronLeftIcon aria-hidden="true" />
              </Button>
              <span className="px-2 text-xs font-semibold tabular-nums">
                {t("page", { page: pageIndex, pages: pageCount })}
              </span>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                onClick={() => table.nextPage()}
                disabled={!table.getCanNextPage()}
                aria-label={t("next")}
                className="rounded-lg border-admin-border bg-white text-admin-ink shadow-none hover:bg-admin-soft"
              >
                <ChevronRightIcon aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
