/* ==========================================================================
   StudyBloom — Tasks Manager View (Filters, Search, Sort & Overdue Section)
   ========================================================================== */

(function (global) {
  'use strict';

  const { localDateStr, uid } = global.StudyBloomStorage;
  const U = global.StudyBloomUtils;

  const filters = {
    search: '',
    priority: 'all',
    subjectId: 'all',
    status: 'all',
    sortBy: 'dueDate'
  };

  function openTaskModal(app, defaults = {}, existing = null) {
    const state = app.state;
    const isEdit = Boolean(existing);
    const subjOptions = `<option value="">No specific subject</option>` + state.subjects
      .map((s) => `<option value="${s.id}" ${(existing?.subjectId || defaults.subjectId) === s.id ? 'selected' : ''}>${U.escapeHtml(s.name)}</option>`)
      .join('');

    const contentHtml = `
      <form id="taskForm" novalidate>
        <div class="form-grid">
          <div class="form-field full">
            <label class="form-label" for="taskTitle">Task name *</label>
            <input class="input" id="taskTitle" type="text" maxlength="160" required placeholder="e.g., Finish math worksheet" value="${U.escapeHtml(existing?.title || '')}" />
          </div>

          <div class="form-field">
            <label class="form-label" for="taskSubject">Select subject</label>
            <select class="select" id="taskSubject">${subjOptions}</select>
          </div>

          <div class="form-field">
            <label class="form-label" for="taskDue">Due date *</label>
            <input class="input" id="taskDue" type="date" required value="${U.escapeHtml(existing?.dueDate || defaults.dueDate || localDateStr())}" />
          </div>

          <div class="form-field full">
            <label class="form-label" for="taskPriority">Priority</label>
            <select class="select" id="taskPriority">
              <option value="high" ${(existing?.priority || 'medium') === 'high' ? 'selected' : ''}>High — do this soon</option>
              <option value="medium" ${(existing?.priority || 'medium') === 'medium' ? 'selected' : ''}>Medium — normal</option>
              <option value="low" ${(existing?.priority || 'medium') === 'low' ? 'selected' : ''}>Low — when you have time</option>
            </select>
          </div>

          <div class="form-field full">
            <label class="form-label" for="taskNotes">Notes <span class="muted" style="font-weight:500;">(optional)</span></label>
            <textarea class="textarea" id="taskNotes" maxlength="400" placeholder="Add a page number or small reminder…">${U.escapeHtml(existing?.notes || '')}</textarea>
          </div>

          <div class="form-field full" id="taskErr" hidden></div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-ghost" id="taskCancel">Cancel</button>
          <button type="submit" class="btn btn-primary" id="taskSubmitBtn">${isEdit ? 'Save Changes' : 'Add Task'}</button>
        </div>
      </form>
    `;

    U.openModal({
      title: isEdit ? 'Edit Task' : 'Add Task',
      subtitle: 'Fill in the basics — only task name and due date are required.',
      contentHtml,
      onMount(bodyEl, close) {
        let submitting = false;
        bodyEl.querySelector('#taskCancel').addEventListener('click', close);
        bodyEl.querySelector('#taskForm').addEventListener('submit', (e) => {
          e.preventDefault();
          if (submitting) return;
          const title = bodyEl.querySelector('#taskTitle').value.trim();
          const subjectId = bodyEl.querySelector('#taskSubject').value;
          const dueDate = bodyEl.querySelector('#taskDue').value;
          const priority = bodyEl.querySelector('#taskPriority').value;
          const notes = bodyEl.querySelector('#taskNotes').value.trim();
          const errEl = bodyEl.querySelector('#taskErr');

          if (!title) {
            errEl.hidden = false;
            errEl.innerHTML = `<span class="form-error" role="alert">Please type a task name.</span>`;
            bodyEl.querySelector('#taskTitle').focus();
            return;
          }
          if (!dueDate || !U.parseLocalDate(dueDate)) {
            errEl.hidden = false;
            errEl.innerHTML = `<span class="form-error" role="alert">Please pick a valid due date.</span>`;
            bodyEl.querySelector('#taskDue').focus();
            return;
          }
          const isDup = state.tasks.some((t) =>
            (!existing || t.id !== existing.id) &&
            t.dueDate === dueDate &&
            t.title.trim().toLowerCase() === title.toLowerCase()
          );
          if (isDup) {
            errEl.hidden = false;
            errEl.innerHTML = `<span class="form-error" role="alert">A task with this exact name is already due on ${U.formatReadableDate(dueDate)}.</span>`;
            return;
          }
          submitting = true;
          const submitBtn = bodyEl.querySelector('#taskSubmitBtn');
          if (submitBtn) submitBtn.disabled = true;

          if (isEdit) {
            Object.assign(existing, { title, subjectId, dueDate, priority, notes });
            close();
            if (app.commit()) U.showToast('Task saved!');
          } else {
            global.StudyBloomStorage.createRecord(state, 'tasks', {
              title,
              subjectId,
              dueDate,
              priority,
              completed: false,
              completedAt: null,
              notes
            });
            close();
            if (app.commit()) U.showToast('Task added!');
          }
        });
      }
    });
  }

  function toggleComplete(app, id) {
    const task = app.state.tasks.find((t) => t.id === id);
    if (!task) return;
    const prevCompleted = task.completed;
    const prevAt = task.completedAt;
    task.completed = !task.completed;
    task.completedAt = task.completed ? new Date().toISOString() : null;
    if (task.completed) {
      U.fireConfetti(72);
      U.playChime(app.state.settings.soundEnabled);
    }
    U.showToast(
      task.completed ? 'Task marked as done!' : 'Task moved back to pending.',
      task.completed ? 'success' : 'info',
      4500,
      {
        label: 'Undo',
        onAction: () => {
          task.completed = prevCompleted;
          task.completedAt = prevAt;
          app.commit();
        }
      }
    );
    app.commit({ checkGoals: task.completed });
  }

  async function deleteTask(app, id) {
    const idx = app.state.tasks.findIndex((t) => t.id === id);
    if (idx === -1) return;
    const task = app.state.tasks[idx];
    const ok = await U.confirmDialog({
      title: 'Delete this task?',
      message: `Are you sure you want to delete “${task.title}”?`,
      confirmText: 'Delete Task'
    });
    if (!ok) return;
    const backup = { ...task };
    app.state.tasks.splice(idx, 1);
    U.showToast('Task deleted.', 'info', 5800, {
      label: 'Undo',
      onAction: () => {
        app.state.tasks.splice(Math.min(idx, app.state.tasks.length), 0, backup);
        app.commit();
      }
    });
    app.commit();
  }

  function renderTaskRow(state, t, todayStr) {
    const subj = U.getSubject(state, t.subjectId);
    const isOverdue = !t.completed && t.dueDate < todayStr;
    const du = U.daysUntil(t.dueDate);
    const dueLabel = t.dueDate === todayStr
      ? 'Today'
      : du === 1 ? 'Tomorrow'
      : du === -1 ? 'Yesterday'
      : U.formatReadableDate(t.dueDate);

    return `
      <div class="task-row ${t.completed ? 'completed' : ''}">
        <button type="button" class="check-btn ${t.completed ? 'checked' : ''}" data-task-toggle="${t.id}" aria-label="${t.completed ? 'Undo done' : 'Mark as Done'}" title="${t.completed ? 'Undo done' : 'Mark as Done'}">
          <svg viewBox="0 0 24 24"><polyline points="5 13 10 18 19 7" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
        <div class="item-body">
          <div class="item-title">${U.escapeHtml(t.title)}</div>
          <div class="item-meta">
            ${subj ? `<span class="chip chip-subject" style="--subj-color:${subj.color};">${U.escapeHtml(subj.name)}</span>` : ''}
            <span class="chip chip-${t.priority}">${t.priority.charAt(0).toUpperCase() + t.priority.slice(1)}</span>
            <span class="item-meta-inline" style="${isOverdue ? 'color:var(--danger);font-weight:700;' : ''}"><i data-lucide="calendar"></i>${U.escapeHtml(dueLabel)}</span>
            ${t.notes ? `<span class="muted" title="${U.escapeHtml(t.notes)}">· ${U.escapeHtml(t.notes.slice(0, 48))}${t.notes.length > 48 ? '…' : ''}</span>` : ''}
          </div>
        </div>
        <div class="item-actions">
          <button type="button" class="icon-btn sm" data-task-edit="${t.id}" aria-label="Edit Task" title="Edit Task"><i data-lucide="pencil"></i></button>
          <button type="button" class="icon-btn sm danger" data-task-delete="${t.id}" aria-label="Delete Task" title="Delete Task"><i data-lucide="trash-2"></i></button>
        </div>
      </div>
    `;
  }

  function applyFilters(tasks) {
    const q = filters.search.trim().toLowerCase();
    const todayStr = localDateStr();
    const list = tasks.filter((t) => {
      if (filters.priority !== 'all' && t.priority !== filters.priority) return false;
      if (filters.subjectId !== 'all' && t.subjectId !== filters.subjectId) return false;
      if (filters.status === 'pending' && t.completed) return false;
      if (filters.status === 'completed' && !t.completed) return false;
      if (filters.status === 'today' && t.dueDate !== todayStr) return false;
      if (filters.status === 'upcoming' && (t.completed || t.dueDate <= todayStr)) return false;
      if (filters.status === 'overdue' && (t.completed || t.dueDate >= todayStr)) return false;
      if (q && !t.title.toLowerCase().includes(q) && !(t.notes || '').toLowerCase().includes(q)) return false;
      return true;
    });

    const pOrder = { high: 0, medium: 1, low: 2 };
    list.sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      if (filters.sortBy === 'priority') return (pOrder[a.priority] ?? 1) - (pOrder[b.priority] ?? 1) || a.dueDate.localeCompare(b.dueDate);
      if (filters.sortBy === 'created') return (b.createdAt || '').localeCompare(a.createdAt || '');
      return a.dueDate.localeCompare(b.dueDate);
    });
    return list;
  }

  function renderTaskListsOnly(container, app) {
    const state = app.state;
    const todayStr = localDateStr();
    const listHost = container.querySelector('#tasksListHost');
    if (!listHost) return;

    const filtered = applyFilters(state.tasks);
    const overdue = filtered.filter((t) => !t.completed && t.dueDate < todayStr);
    const regular = filtered.filter((t) => t.completed || t.dueDate >= todayStr);

    let html = '';
    if (overdue.length && filters.status !== 'completed') {
      html += `
        <section class="overdue-section">
          <h3 class="overdue-title"><i data-lucide="alert-triangle"></i>Overdue Tasks (${overdue.length})</h3>
          <div class="item-list">${overdue.map((t) => renderTaskRow(state, t, todayStr)).join('')}</div>
        </section>
      `;
    }

    if (regular.length) {
      html += `<div class="card"><div class="card-header"><h2 class="card-title">Study Tasks (${regular.length})</h2><span class="chip chip-done">${state.tasks.filter((t) => t.completed).length} completed total</span></div><div class="item-list">${regular.map((t) => renderTaskRow(state, t, todayStr)).join('')}</div></div>`;
    } else if (!overdue.length) {
      html += `<div class="card">${U.emptyStateHtml({
        img: 'empty-tasks.svg',
        title: state.tasks.length ? 'No tasks match your filter' : 'No tasks yet',
        text: state.tasks.length ? 'Try clearing the search box or choosing "All statuses".' : "You haven't added any tasks yet. Start by adding your first task.",
        ctaLabel: state.tasks.length ? 'Clear Filters' : 'Add Task',
        ctaId: state.tasks.length ? 'tasksClearFilters' : 'tasksEmptyAdd'
      })}</div>`;
    }

    listHost.innerHTML = html;

    listHost.querySelector('#tasksEmptyAdd')?.addEventListener('click', () => openTaskModal(app));
    listHost.querySelector('#tasksClearFilters')?.addEventListener('click', () => {
      Object.assign(filters, { search: '', priority: 'all', subjectId: 'all', status: 'all', sortBy: 'dueDate' });
      render(container, app);
    });
    listHost.querySelectorAll('[data-task-toggle]').forEach((b) => b.addEventListener('click', () => toggleComplete(app, b.dataset.taskToggle)));
    listHost.querySelectorAll('[data-task-edit]').forEach((b) => {
      b.addEventListener('click', () => {
        const t = state.tasks.find((x) => x.id === b.dataset.taskEdit);
        if (t) openTaskModal(app, {}, t);
      });
    });
    listHost.querySelectorAll('[data-task-delete]').forEach((b) => b.addEventListener('click', () => deleteTask(app, b.dataset.taskDelete)));
    U.refreshIcons(listHost);
  }

  function render(container, app) {
    const state = app.state;
    const pendingCount = state.tasks.filter((t) => !t.completed).length;

    container.innerHTML = `
      <div class="section-toolbar">
        <div class="toolbar-group">
          <span class="chip chip-warn"><i data-lucide="list-checks"></i>${pendingCount} pending</span>
          <span class="chip chip-done"><i data-lucide="check-circle-2"></i>${state.tasks.length - pendingCount} done</span>
        </div>
        <button type="button" class="btn btn-primary" id="tasksAddBtn"><i data-lucide="plus"></i><span>Add Task</span></button>
      </div>

      <div class="filters-bar">
        <div class="search-input-wrap">
          <i data-lucide="search"></i>
          <input class="input" type="search" id="taskSearchInput" placeholder="Search tasks…" value="${U.escapeHtml(filters.search)}" aria-label="Search tasks" />
        </div>
        <select class="select" id="taskFilterPriority" style="width:auto;min-width:136px;" aria-label="Filter by priority">
          <option value="all" ${filters.priority === 'all' ? 'selected' : ''}>All priorities</option>
          <option value="high" ${filters.priority === 'high' ? 'selected' : ''}>High</option>
          <option value="medium" ${filters.priority === 'medium' ? 'selected' : ''}>Medium</option>
          <option value="low" ${filters.priority === 'low' ? 'selected' : ''}>Low</option>
        </select>
        <select class="select" id="taskFilterSubject" style="width:auto;min-width:146px;" aria-label="Filter by subject">
          <option value="all">All subjects</option>
          ${state.subjects.map((s) => `<option value="${s.id}" ${filters.subjectId === s.id ? 'selected' : ''}>${U.escapeHtml(s.name)}</option>`).join('')}
        </select>
        <select class="select" id="taskFilterStatus" style="width:auto;min-width:146px;" aria-label="Filter by status">
          <option value="all" ${filters.status === 'all' ? 'selected' : ''}>All tasks</option>
          <option value="today" ${filters.status === 'today' ? 'selected' : ''}>Today</option>
          <option value="upcoming" ${filters.status === 'upcoming' ? 'selected' : ''}>Upcoming</option>
          <option value="overdue" ${filters.status === 'overdue' ? 'selected' : ''}>Overdue</option>
          <option value="pending" ${filters.status === 'pending' ? 'selected' : ''}>Pending</option>
          <option value="completed" ${filters.status === 'completed' ? 'selected' : ''}>Completed</option>
        </select>
        <select class="select" id="taskSortBy" style="width:auto;min-width:142px;" aria-label="Sort tasks">
          <option value="dueDate" ${filters.sortBy === 'dueDate' ? 'selected' : ''}>Sort: Due date</option>
          <option value="priority" ${filters.sortBy === 'priority' ? 'selected' : ''}>Sort: Priority</option>
          <option value="created" ${filters.sortBy === 'created' ? 'selected' : ''}>Sort: Newest</option>
        </select>
      </div>

      <div id="tasksListHost"></div>
    `;

    container.querySelector('#tasksAddBtn').addEventListener('click', () => openTaskModal(app));
    container.querySelector('#taskSearchInput').addEventListener('input', (e) => {
      filters.search = e.target.value;
      renderTaskListsOnly(container, app);
    });
    container.querySelector('#taskFilterPriority').addEventListener('change', (e) => { filters.priority = e.target.value; renderTaskListsOnly(container, app); });
    container.querySelector('#taskFilterSubject').addEventListener('change', (e) => { filters.subjectId = e.target.value; renderTaskListsOnly(container, app); });
    container.querySelector('#taskFilterStatus').addEventListener('change', (e) => { filters.status = e.target.value; renderTaskListsOnly(container, app); });
    container.querySelector('#taskSortBy').addEventListener('change', (e) => { filters.sortBy = e.target.value; renderTaskListsOnly(container, app); });

    renderTaskListsOnly(container, app);
    U.refreshIcons(container);
  }

  global.StudyBloomTasks = { render, openTaskModal, toggleComplete, deleteTask };
})(window);
