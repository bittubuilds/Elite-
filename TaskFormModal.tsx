import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { ModalSheet } from './ModalSheet';
import { Task, TASK_XP_VALUE } from '../db/types';
import { formatDisplayDate } from '../lib/dates';

interface TaskFormModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: { title: string; description?: string }) => Promise<void>;
  onDelete?: (task: Task) => void;
  editingTask?: Task | null;
  targetDate: string;
}

export const TaskFormModal: React.FC<TaskFormModalProps> = ({
  open,
  onClose,
  onSubmit,
  onDelete,
  editingTask,
  targetDate,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setTitle(editingTask?.title ?? '');
      setDescription(editingTask?.description ?? '');
      setError(null);
      setSubmitting(false);
    }
  }, [open, editingTask]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError('Enter a task name.');
      return;
    }
    if (trimmed.length > 140) {
      setError('Task name must be 140 characters or fewer.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        title: trimmed,
        description: description.trim() || undefined,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save task.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={editingTask ? 'Edit Task' : 'Add Task'}
      subtitle={`${formatDisplayDate(editingTask?.date ?? targetDate)} · Worth ${TASK_XP_VALUE} XP`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="task-title"
            className="block text-xs font-medium text-neutral-600 dark:text-[#999999]"
          >
            Task name
          </label>
          <input
            id="task-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Complete 90-minute deep work block"
            maxLength={140}
            autoFocus
            className="mt-1.5 h-12 w-full rounded-xl border border-neutral-300 bg-neutral-50 px-3.5 text-sm text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none dark:border-[#303030] dark:bg-[#1C1C1C] dark:text-white dark:placeholder:text-[#666666] dark:focus:border-white"
          />
        </div>

        <div>
          <label
            htmlFor="task-description"
            className="block text-xs font-medium text-neutral-600 dark:text-[#999999]"
          >
            Description (optional)
          </label>
          <textarea
            id="task-description"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Key outcome, standard, or notes"
            maxLength={400}
            className="mt-1.5 w-full resize-none rounded-xl border border-neutral-300 bg-neutral-50 px-3.5 py-3 text-sm text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none dark:border-[#303030] dark:bg-[#1C1C1C] dark:text-white dark:placeholder:text-[#666666] dark:focus:border-white"
          />
        </div>

        {error && (
          <p className="text-xs font-medium text-neutral-900 dark:text-white">{error}</p>
        )}

        <div className="flex items-center gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="h-12 flex-1 rounded-xl border border-neutral-300 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-100 disabled:opacity-50 dark:border-[#303030] dark:text-white dark:hover:bg-[#1C1C1C]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="h-12 flex-1 rounded-xl bg-neutral-950 text-sm font-semibold text-white transition-all hover:bg-neutral-800 active:scale-[0.98] disabled:opacity-50 dark:bg-white dark:text-[#080808] dark:hover:bg-neutral-200"
          >
            {submitting ? 'Saving...' : editingTask ? 'Save Changes' : 'Add Task'}
          </button>
        </div>

        {editingTask && onDelete && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onDelete(editingTask);
            }}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-neutral-300 text-xs font-medium text-neutral-700 transition-colors hover:border-neutral-950 hover:text-neutral-950 dark:border-[#303030] dark:text-[#CCCCCC] dark:hover:border-white dark:hover:text-white"
          >
            <Trash2 className="h-4 w-4" />
            Delete Task
          </button>
        )}
      </form>
    </ModalSheet>
  );
};
