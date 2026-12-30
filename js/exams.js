/* ==========================================================================
   StudyBloom — Exam Planner View (Countdowns, Checklists & Important Topics)
   ========================================================================== */

(function (global) {
  'use strict';

  const { localDateStr, addDays, uid } = global.StudyBloomStorage;
  const U = global.StudyBloomUtils;

  const STATUSES = ['Not Started', 'In Progress', 'Reviewing', 'Ready'];

  function openExamModal(app, existing = null) {
    const state = app.state;
    const isEdit = Boolean(existing);
    const subjOptions = `<option value="">General Subject</option>` + state.subjects
      .map((s) => `<option value="${s.id}" ${existing?.subjectId === s.id ? 'selected' : ''}>${U.escapeHtml(s.name)}</option>`)
      .join('');

    const contentHtml = `
      <form id="examForm" novalidate>
        <div class="form-grid">
          <div class="form-field full">
            <label class="form-label" for="examTitle">Exam Title *</label>
            <input class="input" id="examTitle" type="text" maxlength="120" required placeholder="e.g., Calculus II Midterm" value="${U.escapeHtml(existing?.title || '')}" />
          </div>
          <div class="form-field">
            <label class="form-label" for="examSubject">Subject</label>
            <select class="select" id="examSubject">${subjOptions}</select>
          </div>
          <div class="form-field">
            <label class="form-label" for="examStatus">How prepared are you?</label>
            <select class="select" id="examStatus">
              ${STATUSES.map((st) => `<option value="${st}" ${(existing?.status || 'In Progress') === st ? 'selected' : ''}>${st}</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label class="form-label" for="examDate">Exam Date *</label>
            <input class="input" id="examDate" type="date" required value="${U.escapeHtml(existing?.date || localDateStr(addDays(new Date(), 7)))}" />
          </div>
          <div class="form-field">
            <label class="form-label" for="examTime">Exam Time *</label>
            <input class="input" id="examTime" type="time" required value="${U.escapeHtml(existing?.time || '09:30')}" />
          </div>
          <div class="form-field">
            <label class="form-label" for="examMarks">Total Marks</label>
            <input class="input" id="examMarks" type="number" min="1" max="1000" value="${existing?.totalMarks || 100}" />
          </div>
          <div class="form-field">
            <label class="form-label" for="examVenue">Room / Venue (optional)</label>
            <input class="input" id="examVenue" type="text" maxlength="100" placeholder="e.g., Hall B, Room 204" value="${U.escapeHtml(existing?.venue || '')}" />
          </div>
          <div class="form-field full">
            <label class="form-label" for="examTopics">Important Topics (comma-separated)</label>
            <input class="input" id="examTopics" type="text" placeholder="e.g., Taylor Series, Partial Derivatives, Polar Curves" value="${U.escapeHtml((existing?.topics || []).join(', '))}" />
          </div>
          <div class="form-field full">
            <label class="form-label" for="examNotes">Notes</label>
            <textarea class="textarea" id="examNotes" maxlength="400" placeholder="Allowed materials, syllabus hints…">${U.escapeHtml(existing?.notes || '')}</textarea>
          </div>
          <div class="form-field full" id="examErr" hidden></div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-ghost" id="examCancel">Cancel</button>
          <button type="submit" class="btn btn-primary" id="examSubmitBtn">${isEdit ? 'Save Changes' : 'Add Exam'}</button>
        </div>
      </form>
    `;

    U.openModal({
      title: isEdit ? 'Edit Examination' : 'Add Examination',
      subtitle: 'Stay calm and prepared with countdowns, topics, and revision checklists.',
      contentHtml,
      onMount(bodyEl, close) {
        bodyEl.querySelector('#examCancel').addEventListener('click', close);
        let submitting = false;
        bodyEl.querySelector('#examForm').addEventListener('submit', (e) => {
          e.preventDefault();
          if (submitting) return;
          const title = bodyEl.querySelector('#examTitle').value.trim();
          const subjectId = bodyEl.querySelector('#examSubject').value;
          const status = bodyEl.querySelector('#examStatus').value;
          const date = bodyEl.querySelector('#examDate').value;
          const time = bodyEl.querySelector('#examTime').value || '09:00';
          const totalMarks = Math.max(1, Number(bodyEl.querySelector('#examMarks').value) || 100);
          const venue = bodyEl.querySelector('#examVenue').value.trim();
          const topics = bodyEl.querySelector('#examTopics').value.split(',').map((t) => t.trim()).filter(Boolean);
          const notes = bodyEl.querySelector('#examNotes').value.trim();
          const errEl = bodyEl.querySelector('#examErr');

          if (!title || !date) {
            errEl.hidden = false;
            errEl.innerHTML = `<span class="form-error" role="alert">Exam title and date are required.</span>`;
            return;
          }
          submitting = true;
          const submitBtn = bodyEl.querySelector('#examSubmitBtn');
          if (submitBtn) submitBtn.disabled = true;

          if (isEdit) {
            Object.assign(existing, { title, subjectId, status, date, time, totalMarks, venue, topics, notes });
            close();
            if (app.commit()) U.showToast('Exam details saved!');
          } else {
            global.StudyBloomStorage.createRecord(state, 'exams', {
              subjectId,
              title,
              date,
              time,
              totalMarks,
              status,
              venue,
              topics,
              checklist: topics.slice(0, 4).map((tp) => ({ id: uid('ck'), text: `Revise ${tp}`, done: false })),
              notes
            });
            close();
            if (app.commit()) U.showToast('Exam added!');
          }
        });
      }
    });
  }

  async function deleteExam(app, id) {
    const idx = app.state.exams.findIndex((e) => e.id === id);
    if (idx === -1) return;
    const ex = app.state.exams[idx];
    const ok = await U.confirmDialog({
      title: `Delete “${ex.title}”?`,
      message: 'Its checklist and important topics will also be removed.',
      confirmText: 'Delete Exam'
    });
    if (!ok) return;
    const backup = JSON.parse(JSON.stringify(ex));
    app.state.exams.splice(idx, 1);
    U.showToast('Exam deleted.', 'info', 5800, {
      label: 'Undo',
      onAction: () => {
        app.state.exams.splice(Math.min(idx, app.state.exams.length), 0, backup);
        app.commit();
      }
    });
    app.commit();
  }

  function render(container, app) {
    const state = app.state;
    const sorted = [...state.exams].sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
    const upcomingCount = sorted.filter((e) => (U.daysUntil(e.date) ?? -1) >= 0).length;
    const nextExam = sorted.find((e) => (U.daysUntil(e.date) ?? -1) >= 0);

    const gridHtml = sorted.length
      ? `<div class="exams-grid">${sorted.map((ex) => {
          const subj = U.getSubject(state, ex.subjectId);
          const color = subj?.color || '#D98770';
          const du = U.daysUntil(ex.date);
          const countdownText = du === null ? ''
            : du < 0 ? `${Math.abs(du)}d ago`
            : du === 0 ? 'Today!'
            : du === 1 ? 'Tomorrow!'
            : `In ${du} days`;
          const countdownCls = du !== null && du < 0 ? 'past' : (du !== null && du <= 7 ? 'urgent' : '');
          const ckDone = ex.checklist.filter((c) => c.done).length;
          const ckTotal = ex.checklist.length;
          const ckPct = ckTotal ? Math.round((ckDone / ckTotal) * 100) : 0;

          return `
            <article class="card exam-card card-hover" style="--subj-color:${color};">
              <div class="card-header" style="margin-bottom:0;align-items:flex-start;">
                <div style="display:flex;flex-wrap:wrap;gap:6px;">
                  <span class="exam-countdown ${countdownCls}"><i data-lucide="clock"></i>${countdownText}</span>
                  ${subj ? `<span class="chip chip-subject" style="--subj-color:${color};">${U.escapeHtml(subj.name)}</span>` : ''}
                </div>
                <div class="item-actions">
                  <button type="button" class="icon-btn sm" data-exam-edit="${ex.id}" aria-label="Edit exam"><i data-lucide="pencil"></i></button>
                  <button type="button" class="icon-btn sm danger" data-exam-delete="${ex.id}" aria-label="Delete exam"><i data-lucide="trash-2"></i></button>
                </div>
              </div>

              <div>
                <h3 style="font-family:var(--font-sans);font-size:1.0625rem;font-weight:600;margin-bottom:5px;">${U.escapeHtml(ex.title)}</h3>
                <div class="item-meta">
                  <span class="item-meta-inline"><i data-lucide="calendar"></i>${U.formatReadableDate(ex.date)} · ${U.formatTime12(ex.time)}</span>
                  <span>· ${ex.totalMarks} marks</span>
                  ${ex.venue ? `<span>· ${U.escapeHtml(ex.venue)}</span>` : ''}
                </div>
              </div>

              <div style="display:flex;align-items:center;gap:10px;">
                <label class="form-label" style="margin:0;white-space:nowrap;">Status:</label>
                <select class="select" data-exam-status="${ex.id}" style="min-height:34px;padding:5px 10px;font-size:0.84375rem;">
                  ${STATUSES.map((st) => `<option value="${st}" ${ex.status === st ? 'selected' : ''}>${st}</option>`).join('')}
                </select>
              </div>

              <div>
                <div style="display:flex;justify-content:space-between;font-size:0.8125rem;font-weight:600;margin-bottom:6px;color:var(--text-secondary);">
                  <span>Revision Checklist (${ckDone}/${ckTotal})</span>
                  <span>${ckPct}%</span>
                </div>
                <div class="progress-track" style="margin-bottom:10px;">
                  <div class="progress-fill ${ckPct === 100 ? 'sage' : ''}" style="width:0%;" data-target-width="${ckPct}%"></div>
                </div>
                <div class="checklist-items">
                  ${ex.checklist.length
                    ? ex.checklist.map((ck) => `
                        <div class="checklist-row ${ck.done ? 'done' : ''}">
                          <button type="button" class="check-btn ${ck.done ? 'checked' : ''}" style="flex:0 0 18px;width:18px;height:18px;border-radius:5px;" data-ck-toggle="${ex.id}:${ck.id}" aria-label="Toggle revision step">
                            <svg viewBox="0 0 24 24" style="width:12px;height:12px;"><polyline points="5 13 10 18 19 7" stroke-linecap="round" stroke-linejoin="round"/></svg>
                          </button>
                          <span style="flex:1;">${U.escapeHtml(ck.text)}</span>
                          <button type="button" class="icon-btn sm danger" style="width:26px;height:26px;" data-ck-del="${ex.id}:${ck.id}" aria-label="Remove item"><i data-lucide="x"></i></button>
                        </div>
                      `).join('')
                    : `<p class="muted" style="font-size:0.8125rem;">Add revision steps below to track readiness.</p>`
                  }
                </div>
                <form class="inline-add-row" data-ck-form="${ex.id}">
                  <input class="input" type="text" placeholder="Add revision checklist item…" style="min-height:34px;padding:6px 10px;font-size:0.84375rem;" />
                  <button type="submit" class="btn btn-secondary btn-sm">Add</button>
                </form>
              </div>

              <div>
                <div style="font-size:0.8125rem;font-weight:600;color:var(--text-secondary);margin-bottom:6px;">Important Topics</div>
                <div class="topics-wrap">
                  ${ex.topics.map((tp, idx) => `
                    <span class="topic-tag">${U.escapeHtml(tp)}
                      <button type="button" data-topic-del="${ex.id}:${idx}" aria-label="Remove topic" style="color:var(--text-muted);display:inline-grid;"><i data-lucide="x" style="width:13px;height:13px;"></i></button>
                    </span>
                  `).join('')}
                </div>
                <form class="inline-add-row" data-topic-form="${ex.id}">
                  <input class="input" type="text" placeholder="Add important topic…" style="min-height:34px;padding:6px 10px;font-size:0.84375rem;" />
                  <button type="submit" class="btn btn-ghost btn-sm">+ Topic</button>
                </form>
              </div>
              ${ex.notes ? `<p class="muted" style="font-size:0.8125rem;border-top:1px dashed var(--border-subtle);padding-top:9px;">${U.escapeHtml(ex.notes)}</p>` : ''}
            </article>
          `;
        }).join('')}</div>`
      : `<div class="card">${U.emptyStateHtml({
          img: 'empty-exams.svg',
          title: 'No upcoming exams added.',
          text: 'Add your next exam date to track countdowns and revision topics.',
          ctaLabel: 'Add Exam',
          ctaId: 'examEmptyAdd'
        })}</div>`;

    container.innerHTML = `
      <div class="section-toolbar">
        <div class="toolbar-group">
          <span class="chip chip-warn"><i data-lucide="graduation-cap"></i>${upcomingCount} upcoming</span>
          ${nextExam ? `<span class="chip chip-done"><i data-lucide="clock"></i>Next: ${U.escapeHtml(nextExam.title)} (${U.daysUntil(nextExam.date) === 0 ? 'Today' : `${U.daysUntil(nextExam.date)}d`})</span>` : ''}
        </div>
        <button type="button" class="btn btn-primary" id="examAddBtn"><i data-lucide="plus"></i><span>Add Exam</span></button>
      </div>
      ${gridHtml}
    `;

    container.querySelector('#examAddBtn')?.addEventListener('click', () => openExamModal(app));
    container.querySelector('#examEmptyAdd')?.addEventListener('click', () => openExamModal(app));

    container.querySelectorAll('[data-exam-edit]').forEach((b) => {
      b.addEventListener('click', () => {
        const ex = state.exams.find((x) => x.id === b.dataset.examEdit);
        if (ex) openExamModal(app, ex);
      });
    });
    container.querySelectorAll('[data-exam-delete]').forEach((b) => b.addEventListener('click', () => deleteExam(app, b.dataset.examDelete)));

    container.querySelectorAll('[data-exam-status]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const ex = state.exams.find((x) => x.id === sel.dataset.examStatus);
        if (!ex) return;
        ex.status = sel.value;
        if (sel.value === 'Ready') U.fireConfetti(70);
        U.showToast(`Exam status set to ${sel.value}.`, 'success');
        app.commit();
      });
    });

    container.querySelectorAll('[data-ck-toggle]').forEach((b) => {
      b.addEventListener('click', () => {
        const [exId, ckId] = b.dataset.ckToggle.split(':');
        const ex = state.exams.find((x) => x.id === exId);
        const item = ex?.checklist.find((c) => c.id === ckId);
        if (!item) return;
        item.done = !item.done;
        if (ex.checklist.every((c) => c.done) && ex.checklist.length > 0) {
          U.fireConfetti(90);
          U.showToast(`Checklist complete for ${ex.title}!`, 'success');
        }
        app.commit();
      });
    });

    container.querySelectorAll('[data-ck-del]').forEach((b) => {
      b.addEventListener('click', () => {
        const [exId, ckId] = b.dataset.ckDel.split(':');
        const ex = state.exams.find((x) => x.id === exId);
        if (!ex) return;
        ex.checklist = ex.checklist.filter((c) => c.id !== ckId);
        app.commit();
      });
    });

    container.querySelectorAll('[data-ck-form]').forEach((form) => {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const input = form.querySelector('input');
        const text = input.value.trim();
        if (!text) return;
        const ex = state.exams.find((x) => x.id === form.dataset.ckForm);
        if (!ex) return;
        ex.checklist.push({ id: uid('ck'), text, done: false });
        U.showToast('Added revision item.', 'info');
        app.commit();
      });
    });

    container.querySelectorAll('[data-topic-form]').forEach((form) => {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const input = form.querySelector('input');
        const text = input.value.trim();
        if (!text) return;
        const ex = state.exams.find((x) => x.id === form.dataset.topicForm);
        if (!ex) return;
        if (!ex.topics.includes(text)) ex.topics.push(text);
        app.commit();
      });
    });

    container.querySelectorAll('[data-topic-del]').forEach((b) => {
      b.addEventListener('click', () => {
        const [exId, idxStr] = b.dataset.topicDel.split(':');
        const ex = state.exams.find((x) => x.id === exId);
        if (!ex) return;
        ex.topics.splice(Number(idxStr), 1);
        app.commit();
      });
    });

    U.refreshIcons(container);
  }

  global.StudyBloomExams = { render, openExamModal };
})(window);
