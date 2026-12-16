"use client";

import { useMutation, useQuery } from "convex/react";
import { useState, type FormEvent } from "react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import {
  AVAILABILITY_BADGE_CLASSES,
  AVAILABILITY_LABELS,
  CATEGORY_LABELS,
  CONDITION_LABELS,
  type Availability,
  type Category,
  type Condition,
} from "../lib/labels";

interface MyTool {
  _id: Id<"tools">;
  name: string;
  category: Category;
  condition: Condition;
  description: string;
  availability: Availability;
}

type FormMode =
  | { kind: "closed" }
  | { kind: "add" }
  | { kind: "edit"; toolId: Id<"tools"> };

const DEFAULT_CATEGORY: Category = "power_tools";
const DEFAULT_CONDITION: Condition = "good";

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

export function MyListingsTab() {
  const tools = useQuery(api.tools.listMine) as MyTool[] | undefined;
  const createTool = useMutation(api.tools.create);
  const updateTool = useMutation(api.tools.update);
  const removeTool = useMutation(api.tools.remove);

  const [formMode, setFormMode] = useState<FormMode>({ kind: "closed" });
  const [name, setName] = useState("");
  const [category, setCategory] = useState<Category>(DEFAULT_CATEGORY);
  const [condition, setCondition] = useState<Condition>(DEFAULT_CONDITION);
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function openAddForm() {
    setError(null);
    setName("");
    setCategory(DEFAULT_CATEGORY);
    setCondition(DEFAULT_CONDITION);
    setDescription("");
    setFormMode({ kind: "add" });
  }

  function openEditForm(tool: MyTool) {
    setError(null);
    setName(tool.name);
    setCategory(tool.category);
    setCondition(tool.condition);
    setDescription(tool.description);
    setFormMode({ kind: "edit", toolId: tool._id });
  }

  function closeForm() {
    setFormMode({ kind: "closed" });
    setError(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedDescription = description.trim();
    if (!trimmedName || !trimmedDescription) {
      setError("Please enter both a tool name and a description.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      if (formMode.kind === "add") {
        await createTool({
          name: trimmedName,
          category,
          condition,
          description: trimmedDescription,
        });
      } else if (formMode.kind === "edit") {
        await updateTool({
          toolId: formMode.toolId,
          name: trimmedName,
          category,
          condition,
          description: trimmedDescription,
        });
      }
      setFormMode({ kind: "closed" });
    } catch (err) {
      setError(extractErrorMessage(err, "Could not save Tool Listing."));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(toolId: Id<"tools">) {
    setError(null);
    setDeletingId(toolId);
    try {
      await removeTool({ toolId });
    } catch (err) {
      setError(extractErrorMessage(err, "Could not remove Tool Listing."));
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">My Listings</h2>
          <p className="text-sm text-slate-600">
            Manage the Tool Listings you share with neighbors.
          </p>
        </div>
        {formMode.kind === "closed" && (
          <button
            type="button"
            onClick={openAddForm}
            className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-800"
          >
            Add Tool
          </button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {error}
        </div>
      )}

      {formMode.kind !== "closed" && (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-stone-200 bg-white p-5"
        >
          <div className="flex items-center justify-between border-b border-stone-100 pb-3">
            <h3 className="text-base font-semibold text-slate-900">
              {formMode.kind === "add" ? "Add Tool Listing" : "Edit Tool Listing"}
            </h3>
            <button
              type="button"
              onClick={closeForm}
              className="text-sm font-medium text-slate-500 hover:text-slate-800"
            >
              Cancel
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-1">
              <label
                htmlFor="tool-name"
                className="block text-xs font-medium text-slate-700"
              >
                Tool Name
              </label>
              <input
                id="tool-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Cordless Drill"
                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="tool-category"
                className="block text-xs font-medium text-slate-700"
              >
                Category
              </label>
              <select
                id="tool-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as Category)}
                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
              >
                {(Object.entries(CATEGORY_LABELS) as [Category, string][]).map(
                  ([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  )
                )}
              </select>
            </div>

            <div>
              <label
                htmlFor="tool-condition"
                className="block text-xs font-medium text-slate-700"
              >
                Condition
              </label>
              <select
                id="tool-condition"
                value={condition}
                onChange={(e) => setCondition(e.target.value as Condition)}
                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
              >
                {(Object.entries(CONDITION_LABELS) as [Condition, string][]).map(
                  ([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  )
                )}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="tool-description"
              className="block text-xs font-medium text-slate-700"
            >
              Description
            </label>
            <textarea
              id="tool-description"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief note on what is included or any care tips."
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={closeForm}
              className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-stone-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-800 disabled:opacity-50"
            >
              {submitting
                ? "Saving..."
                : formMode.kind === "add"
                  ? "Save Tool"
                  : "Save Changes"}
            </button>
          </div>
        </form>
      )}

      {tools === undefined ? (
        <div className="rounded-xl border border-stone-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading your Tool Listings...
        </div>
      ) : tools.length === 0 ? (
        <div className="rounded-xl border border-stone-200 bg-white p-8 text-center">
          <p className="text-sm font-medium text-slate-900">
            You have not listed any tools yet.
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Click Add Tool to share a tool with your neighbors.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {tools.map((tool) => (
            <div
              key={tool._id}
              className="flex flex-col justify-between rounded-xl border border-stone-200 bg-white p-5"
            >
              <div>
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

                <p className="mt-3 text-sm text-slate-600">{tool.description}</p>
              </div>

              <div className="mt-4 flex items-center justify-end gap-2 border-t border-stone-100 pt-3">
                <button
                  type="button"
                  onClick={() => openEditForm(tool)}
                  className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-stone-50"
                >
                  Edit
                </button>
                {confirmDeleteId === tool._id ? (
                  <>
                    <button
                      type="button"
                      disabled={deletingId === tool._id}
                      onClick={() => {
                        setConfirmDeleteId(null);
                        void handleDelete(tool._id);
                      }}
                      className="rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-800 disabled:opacity-50"
                    >
                      {deletingId === tool._id ? "Deleting..." : "Confirm delete"}
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === tool._id}
                      onClick={() => setConfirmDeleteId(null)}
                      className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-stone-50 disabled:opacity-50"
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={deletingId === tool._id}
                    onClick={() => setConfirmDeleteId(tool._id)}
                    className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-800 hover:bg-rose-100 disabled:opacity-50"
                  >
                    {deletingId === tool._id ? "Deleting..." : "Delete"}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
