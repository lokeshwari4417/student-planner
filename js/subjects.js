/* ==========================================================================
   StudyBloom — Subjects Management View
   ========================================================================== */

(function (global) {
  'use strict';

  const { uid } = global.StudyBloomStorage;
  const U = global.StudyBloomUtils;

  function openSubjectModal(app, existing = null) {
    const state = app.state;
    const isEdit = Boolean(existing);
    let selectedColor = existing?.color || U.SUBJECT_SWATCHES[state.subjects.length % U.SUBJECT_SWATCHES.length];

    const contentHtml = `
      <form id="subjectForm" novalidate>
        <div class="form-grid">
          <div class="form-field full">
            <label class="form-label" for="subjName">Subject Name *</label>
            <input class="input" id="subjName" type="text" maxlength="60" required placeholder="e.g., Biology, World History, Linear Algebra" value="${U.escapeHtml(existing?.name || '')}" />
          </div>

          <div class="form-field">
            <label class="form-label" for="subjTeacher">Teacher / Professor (optional)</label>
            <input class="input" id="subjTeacher" type="text" maxlength="80" placeholder="e.g., Dr. Elena Brooks" value="${U.escapeHtml(existing?.teacher || '')}" />
          </div>

          <div class="form-field">
            <label class="form-label" for="subjTarget">Target Study Hours *</label>
            <input class="input" id="subjTarget" type="number" min="1" max="500" step="1" required value="${existing?.targetHours || 20}" />
          </div>

          <div class="form-field full">
            <label class="form-label" for="subjDesc">Description <span class="muted" style="font-weight:500;">(optional)</span></label>
            <input class="input" id="subjDesc" type="text" maxlength="240" placeholder="e.g., Core semester course or exam syllabus notes" value="${U.escapeHtml(existing?.description || '')}" />
          </div>

          <div class="form-field full">
            <label class="form-label">Subject Color</label>
            <div class="swatch-grid" id="subjSwatches">
              ${U.SUBJECT_SWATCHES.map((hex) => `
                <button type="button" class="swatch-btn ${hex.toLowerCase() === selectedColor.toLowerCase() ? 'selected' : ''}" data-swatch="${hex}" style="background:${hex};" aria-label="Select color ${hex}"></button>
              `).join('')}
            </div>
          </div>

          <div class="form-field full" id="subjErr" hidden></div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-ghost" id="subjCancel">Cancel</button>
          <button type="submit" class="btn btn-primary" id="subjSubmitBtn">${isEdit ? 'Save Changes' : 'Add Subject'}</button>
        </div>
      </form>
    `;

    U.openModal({
      title: isEdit ? 'Edit Subject' : 'Add New Subject',
      subtitle: 'Completed hours automatically update from your sessions and Pomodoro sprints.',
      contentHtml,
      onMount(bodyEl, close) {
        bodyEl.querySelectorAll('[data-swatch]').forEach((btn) => {
          btn.addEventListener('click', () => {
            selectedColor = btn.dataset.swatch;
            bodyEl.querySelectorAll('[data-swatch]').forEach((b) => b.classList.remove('selected'));
            btn.classList.add('selected');
          });
        });

        bodyEl.querySelector('#subjCancel').addEventListener('click', close);

        let submitting = false;
        bodyEl.querySelector('#subjectForm').addEventListener('submit', (e) => {
          e.preventDefault();
          if (submitting) return;
          const name = bodyEl.querySelector('#subjName').value.trim();
          const teacher = bodyEl.querySelector('#subjTeacher').value.trim();
          const description = bodyEl.querySelector('#subjDesc').value.trim();
          const targetHours = Number(bodyEl.querySelector('#subjTarget').value);
          const errEl = bodyEl.querySelector('#subjErr');

          if (!name) {
            errEl.hidden = false;
            errEl.innerHTML = `<span class="form-error" role="alert">Please enter a subject name.</span>`;
            return;
          }
          const dupSubj = state.subjects.some((s) => (!existing || s.id !== existing.id) && s.name.trim().toLowerCase() === name.toLowerCase());
          if (dupSubj) {
            errEl.hidden = false;
            errEl.innerHTML = `<span class="form-error" role="alert">You already have a subject named “${U.escapeHtml(name)}”.</span>`;
            return;
          }
          if (!targetHours || targetHours < 1) {
            errEl.hidden = false;
            errEl.innerHTML = `<span class="form-error" role="alert">Goal hours must be at least 1 hour.</span>`;
            return;
          }
          submitting = true;
          const submitBtn = bodyEl.querySelector('#subjSubmitBtn');
          if (submitBtn) submitBtn.disabled = true;

          if (isEdit) {
            Object.assign(existing, { name, teacher, description, targetHours, color: selectedColor });
            close();
            if (app.commit()) U.showToast(`Saved ${name}!`);
          } else {
            global.StudyBloomStorage.createRecord(state, 'subjects', {
              name,
              teacher,
              description,
              targetHours,
              color: selectedColor
            });
            close();
            if (app.commit()) U.showToast(`Added ${name} to My Subjects!`);
          }
        });
      }
    });
  }

  async function deleteSubject(app, id) {
    const Storage = global.StudyBloomStorage;
    const subj = Storage.findById(app.state, 'subjects', id);
    if (!subj) return;
    const ok = await U.confirmDialog({
      title: `Delete “${subj.name}”?`,
      message: 'Your saved tasks, timetable sessions, exams, and study hours will stay safe (unlinked from this subject).',
      confirmText: 'Delete Subject'
    });
    if (!ok) return;
    const res = Storage.deleteRecord(app.state, 'subjects', id);
    if (!res) return;
    if (app.commit()) {
      U.showToast(`Deleted ${subj.name}.`, 'info', 5800, {
        label: 'Undo',
        onAction: () => {
          app.state.subjects.splice(Math.min(res.index, app.state.subjects.length), 0, res.removed);
          res.affected.forEach(({ col, id: itemId }) => {
            const linked = Storage.findById(app.state, col, itemId);
            if (linked) linked.subjectId = res.removed.id;
          });
          app.commit();
        }
      });
    }
  }

  function render(container, app) {
    const state = app.state;
    const totalTargetHrs = state.subjects.reduce((a, s) => a + (Number(s.targetHours) || 0), 0);
    const totalDoneMins = state.subjects.reduce((a, s) => a + U.getSubjectMinutes(state, s.id), 0);

    const gridHtml = state.subjects.length
      ? `<div class="subjects-grid">${state.subjects.map((s, idx) => {
          const doneMins = U.getSubjectMinutes(state, s.id);
          const doneHrs = doneMins / 60;
          const pct = Math.min(100, Math.round((doneHrs / Math.max(1, Number(s.targetHours) || 1)) * 100));
          const pendingTasks = state.tasks.filter((t) => t.subjectId === s.id && !t.completed).length;
          const upcomingExams = state.exams.filter((e) => e.subjectId === s.id && (U.daysUntil(e.date) ?? -1) >= 0).length;

          return `
            <article class="subject-card" style="--subj-color:${s.color};animation-delay:${idx * 45}ms;">
              <div class="subject-card-accent"></div>
              <div class="subject-head">
                <div style="display:flex;align-items:center;gap:12px;min-width:0;">
                  <div class="subject-icon-badge">${U.escapeHtml(s.name.slice(0, 1).toUpperCase())}</div>
                  <div style="min-width:0;">
                    <h3 class="subject-name">${U.escapeHtml(s.name)}</h3>
                    <p class="subject-teacher">${s.teacher ? U.escapeHtml(s.teacher) : 'Self-guided study'}</p>
                  </div>
                </div>
                <div class="item-actions">
                  <button type="button" class="icon-btn sm" data-subj-edit="${s.id}" aria-label="Edit ${U.escapeHtml(s.name)}"><i data-lucide="pencil"></i></button>
                  <button type="button" class="icon-btn sm danger" data-subj-delete="${s.id}" aria-label="Delete ${U.escapeHtml(s.name)}"><i data-lucide="trash-2"></i></button>
                </div>
              </div>
              ${s.description ? `<p class="muted" style="font-size:0.8125rem;line-height:1.45;">${U.escapeHtml(s.description)}</p>` : ''}

              <div class="subject-metrics">
                <div class="subject-hours-big">${doneHrs.toFixed(1)}h <span>/ ${s.targetHours}h target</span></div>
                <span class="subject-pct">${pct}%</span>
              </div>

              <div class="progress-track lg">
                <div class="progress-fill" style="width:0%;background:${s.color};" data-target-width="${pct}%"></div>
              </div>

              <div class="subject-footer">
                <span>${pendingTasks} open task${pendingTasks === 1 ? '' : 's'} · ${upcomingExams} exam${upcomingExams === 1 ? '' : 's'}</span>
                <button type="button" class="text-link-btn" data-subj-session="${s.id}"><i data-lucide="plus"></i>Session</button>
              </div>
            </article>
          `;
        }).join('')}</div>`
      : `<div class="card">${U.emptyStateHtml({
          img: 'empty-subjects.svg',
          title: 'No subjects added yet.',
          text: 'Add your subjects to organize your study schedule.',
          ctaLabel: 'Add Subject',
          ctaId: 'subjEmptyAdd'
        })}</div>`;

    container.innerHTML = `
      <div class="section-toolbar">
        <div class="toolbar-group">
          <span class="chip chip-done"><i data-lucide="book-open"></i>${state.subjects.length} active subjects</span>
          <span class="chip chip-warn"><i data-lucide="clock"></i>${(totalDoneMins / 60).toFixed(1)}h of ${totalTargetHrs}h completed</span>
        </div>
        <button type="button" class="btn btn-primary" id="subjAddBtn"><i data-lucide="plus"></i><span>Add Subject</span></button>
      </div>
      ${gridHtml}
    `;

    container.querySelector('#subjAddBtn')?.addEventListener('click', () => openSubjectModal(app));
    container.querySelector('#subjEmptyAdd')?.addEventListener('click', () => openSubjectModal(app));
    container.querySelectorAll('[data-subj-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const s = state.subjects.find((x) => x.id === btn.dataset.subjEdit);
        if (s) openSubjectModal(app, s);
      });
    });
    container.querySelectorAll('[data-subj-delete]').forEach((btn) => {
      btn.addEventListener('click', () => deleteSubject(app, btn.dataset.subjDelete));
    });
    container.querySelectorAll('[data-subj-session]').forEach((btn) => {
      btn.addEventListener('click', () => global.StudyBloomSchedule.openSessionModal(app, { subjectId: btn.dataset.subjSession }));
    });

    U.refreshIcons(container);
  }

  global.StudyBloomSubjects = { render, openSubjectModal, deleteSubject };
})(window);
