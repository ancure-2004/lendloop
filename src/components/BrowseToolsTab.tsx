"use client";

import { useMutation, useQuery } from "convex/react";
import { useState, type FormEvent } from "react";
import { api } from "../../convex/_generated/api";
import {
  AVAILABILITY_BADGE_CLASSES,
  AVAILABILITY_LABELS,
  CATEGORY_LABELS,
  CONDITION_LABELS,
  categoryImage,
  type Availability,
  type Category,
  type Condition,
} from "../lib/labels";

interface BrowseToolRow {
  _id: string;
  name: string;
  category: Category;
  condition: Condition;
  description: string;
  ownerId: string;
  availability: Availability;
  lenderDisplayName: string;
  lenderIsTrusted: boolean;
}

const CATEGORY_OPTIONS = Object.entries(CATEGORY_LABELS) as [
  Category,
  string,
][];

export function BrowseToolsTab() {
  const [selectedCategory, setSelectedCategory] = useState<Category | "">("");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeToolId, setActiveToolId] = useState<string | null>(null);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [requestedToolId, setRequestedToolId] = useState<string | null>(null);

  const todayIso = new Date().toISOString().slice(0, 10);

  const currentUser = useQuery(api.users.currentUser, {});
  const tools = useQuery(
    api.tools.listBrowse,
    selectedCategory ? { category: selectedCategory } : {}
  ) as BrowseToolRow[] | undefined;
  const requestLoan = useMutation(api.loans.request);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredTools = tools?.filter((tool) => {
    if (!normalizedQuery) return true;
    return (
      tool.name.toLowerCase().includes(normalizedQuery) ||
      tool.description.toLowerCase().includes(normalizedQuery)
    );
  });

  function openRequestForm(toolId: string) {
    setActiveToolId(toolId);
    setStartDate("");
    setEndDate("");
    setFormError(null);
    setRequestedToolId(null);
  }

  function closeRequestForm() {
    setActiveToolId(null);
    setFormError(null);
  }

  async function handleSubmit(e: FormEvent, toolId: string) {
    e.preventDefault();
    setFormError(null);

    if (!startDate || !endDate) {
      setFormError("Please select both a start date and an end date.");
      return;
    }
    if (endDate < startDate) {
      setFormError("End date must be on or after start date.");
      return;
    }

    setSubmitting(true);
    try {
      await requestLoan({
        toolId: toolId as Parameters<typeof requestLoan>[0]["toolId"],
        startDate,
        endDate,
      });
      setActiveToolId(null);
      setRequestedToolId(toolId);
      setStartDate("");
      setEndDate("");
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Could not submit loan request."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section aria-label="Browse Tools" className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Browse Tool Listings
          </h2>
          <p className="text-sm text-slate-600">
            Find tools shared by neighbors and request a date-range Loan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            aria-label="Search tools"
            placeholder="Search tools..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
          />
          <label
            htmlFor="browse-category-filter"
            className="text-sm font-medium text-slate-700"
          >
            Category
          </label>
          <select
            id="browse-category-filter"
            value={selectedCategory}
            onChange={(e) =>
              setSelectedCategory(e.target.value as Category | "")
            }
            className="rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
          >
            <option value="">All Categories</option>
            {CATEGORY_OPTIONS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filteredTools === undefined ? (
        <div
          aria-label="Loading tool listings"
          className="grid gap-4 sm:grid-cols-2"
        >
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-44 animate-pulse rounded-xl border border-stone-200 bg-white p-5"
            />
          ))}
        </div>
      ) : filteredTools.length === 0 ? (
        <div className="rounded-xl border border-stone-200 bg-white p-8 text-center">
          <p className="text-sm font-medium text-slate-900">
            No Tool Listings found
          </p>
          <p className="mt-1 text-sm text-slate-600">
            {normalizedQuery
              ? "Try a different search term or clear the search filter."
              : selectedCategory
                ? "Try selecting All Categories to see more tools."
                : "Check back soon as neighbors publish new Tool Listings."}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {filteredTools.map((tool) => {
            const isOwnTool = currentUser?._id === tool.ownerId;
            const isFormOpen = activeToolId === tool._id;
            const wasRequested = requestedToolId === tool._id;

            return (
              <article
                key={tool._id}
                className="flex flex-col justify-between rounded-xl border border-stone-200 bg-white p-5"
              >
                <div className="space-y-3">
                  <div className="overflow-hidden rounded-lg border border-stone-200 bg-stone-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={categoryImage(tool.category)}
                      alt={CATEGORY_LABELS[tool.category]}
                      className="aspect-[16/9] w-full object-cover"
                    />
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold text-slate-900">
                        {tool.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {CATEGORY_LABELS[tool.category]} ·{" "}
                        {CONDITION_LABELS[tool.condition]}
                      </p>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${AVAILABILITY_BADGE_CLASSES[tool.availability]}`}
                    >
                      {AVAILABILITY_LABELS[tool.availability]}
                    </span>
                  </div>

                  <p className="text-sm leading-relaxed text-slate-600">
                    {tool.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-slate-600">
                    <span>
                      Lender:{" "}
                      <strong className="font-medium text-slate-900">
                        {tool.lenderDisplayName}
                      </strong>
                    </span>
                    {tool.lenderIsTrusted && (
                      <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">
                        Trusted Lender
                      </span>
                    )}
                  </div>
                </div>

                {!isOwnTool && (
                  <div className="mt-4 border-t border-stone-100 pt-4">
                    {wasRequested && !isFormOpen && (
                      <p className="mb-2 text-xs font-medium text-emerald-800">
                        Loan request sent.
                      </p>
                    )}

                    {!isFormOpen ? (
                      <button
                        type="button"
                        onClick={() => openRequestForm(tool._id)}
                        className="inline-flex items-center justify-center rounded-md bg-emerald-700 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                      >
                        Request to borrow
                      </button>
                    ) : (
                      <form
                        noValidate
                        onSubmit={(e) => handleSubmit(e, tool._id)}
                        className="space-y-3"
                      >
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label
                              htmlFor={`start-${tool._id}`}
                              className="block text-xs font-medium text-slate-700"
                            >
                              Start date
                            </label>
                            <input
                              id={`start-${tool._id}`}
                              type="date"
                              min={todayIso}
                              value={startDate}
                              onChange={(e) => setStartDate(e.target.value)}
                              className="mt-1 block w-full rounded-md border border-stone-300 bg-white px-2.5 py-1.5 text-sm tabular-nums text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor={`end-${tool._id}`}
                              className="block text-xs font-medium text-slate-700"
                            >
                              End date
                            </label>
                            <input
                              id={`end-${tool._id}`}
                              type="date"
                              min={startDate || todayIso}
                              value={endDate}
                              onChange={(e) => setEndDate(e.target.value)}
                              className="mt-1 block w-full rounded-md border border-stone-300 bg-white px-2.5 py-1.5 text-sm tabular-nums text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                            />
                          </div>
                        </div>

                        {formError && (
                          <p
                            role="alert"
                            className="text-xs font-medium text-rose-700"
                          >
                            {formError}
                          </p>
                        )}

                        <div className="flex items-center gap-2">
                          <button
                            type="submit"
                            disabled={submitting}
                            className="inline-flex items-center justify-center rounded-md bg-emerald-700 px-3.5 py-1.5 text-sm font-medium text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {submitting ? "Sending..." : "Send request"}
                          </button>
                          <button
                            type="button"
                            onClick={closeRequestForm}
                            className="inline-flex items-center justify-center rounded-md border border-stone-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-stone-50"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
