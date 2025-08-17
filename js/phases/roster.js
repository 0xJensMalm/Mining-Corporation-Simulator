function viewRoster(gs, onNext){
    const root = document.createElement('section');
    root.className = 'modal sketch';
  
    const staffOptions = s => `<option value="${s.id}">${s.name} (sk:${s.skill}/ft:${s.fatigue}${s.injured?'⚕':''})</option>`;
    const veinOptions = v => `<option value="${v.id}">${v.id} — ${v.mineral} (rich:${Math.round(v.richness*100)}% depth:${v.depth})</option>`;
  
    root.innerHTML = `
      <h2>Shift Management <span class="small">/ <a href="#" id="tab-staff">Staff Management</a></span></h2>
      <div class="row mt-8">
        <div class="col" style="flex:2">
          <strong>Staff Overview</strong>
          <table class="table mt-8">
            <thead>
              <tr>
                <th>Name</th><th>Skill</th><th>Efficiency</th><th>Health</th><th>Wage</th><th>Tool</th><th>Assignment</th>
              </tr>
            </thead>
            <tbody id="tbl-staff"></tbody>
          </table>
        </div>
        <div class="col" style="flex:1">
          <strong>Assign Staff</strong>
          <table class="table mt-8">
            <thead><tr><th>Staff</th><th>→</th><th>Assign to</th></tr></thead>
            <tbody>
              <tr>
                <td>
                  <select id="sel-staff" style="width:100%">
                    <option value="">(select staff)</option>
                  </select>
                </td>
                <td class="small" style="text-align:center">→</td>
                <td>
                  <select id="sel-vein" style="width:100%">
                    <option value="">(select vein)</option>
                    ${gs.veins.map(veinOptions).join('')}
                  </select>
                </td>
              </tr>
            </tbody>
          </table>
          <div class="actions">
            <button class="btn btn-primary" id="btn-assign" disabled>Assign</button>
          </div>
        </div>
      </div>

      <div class="row mt-16">
        <div class="col" style="flex:1">
          <strong>Hiring Pool</strong>
          <table class="table mt-8">
            <thead><tr><th>Name</th><th>Skill</th><th>Wage</th><th></th></tr></thead>
            <tbody id="tbl-hire"></tbody>
          </table>
        </div>
        <div class="col" style="flex:2">
          <strong>Vein Status</strong>
          <table class="table mt-8">
            <thead>
              <tr>
                <th>Vein</th><th>Mineral</th><th>Richness</th><th>Depth</th><th>Hazard</th><th>Assigned Workers</th>
              </tr>
            </thead>
            <tbody id="tbl-veins"></tbody>
          </table>
        </div>
      </div>
      <div class="actions">
        <button class="btn btn-ghost" id="btn-next">Start Shift →</button>
      </div>
    `;
  
    // Staff table
    const tbody = root.querySelector('#tbl-staff');
    const assignmentOf = sid => gs.assignments.find(a=>a.staffId===sid)?.veinId || '-';
    const toolCell = s => {
      const ta = gs.toolAssignments && gs.toolAssignments[s.id];
      if (!ta) return '-';
      const t = (gs.tools||[]).find(tt=>tt.id===ta.toolId);
      const cap = str => str ? str.charAt(0).toUpperCase() + str.slice(1) : 'Tool';
      return `${cap(t?.type||'Tool')} (+${Math.round((ta.efficiency||0)*100)})`;
    };
    tbody.innerHTML = gs.staff.map(s => `
      <tr>
        <td>${s.name} ${s.injured?'<span title="injured">⚕</span>':''}</td>
        <td>${s.skill}</td>
        <td>${s.efficiency||Math.round(0.5*(s.skill||50)+0.5*(gs.morale||70))}%</td>
        <td>${Math.max(0, s.health||100)}%</td>
        <td>$${s.wage}</td>
        <td>${toolCell(s)}</td>
        <td>${assignmentOf(s.id)}</td>
      </tr>
    `).join('');
  
    // Fill Staff select with only unassigned staff
    const selStaff = root.querySelector('#sel-staff');
    const assignedSet = new Set(gs.assignments.map(a=>a.staffId));
    selStaff.innerHTML += gs.staff.filter(s=>!assignedSet.has(s.id)).map(staffOptions).join('');
  
    // Assign button enable/disable
    const selVein = root.querySelector('#sel-vein');
    const btnAssign = root.querySelector('#btn-assign');
    function updateAssignBtn(){ btnAssign.disabled = !(selStaff.value && selVein.value); }
    selStaff.addEventListener('change', updateAssignBtn);
    selVein.addEventListener('change', updateAssignBtn);
    btnAssign.addEventListener('click', ()=>{
      State.assign(Number(selStaff.value), selVein.value);
      const newView = viewRoster(gs, onNext); root.replaceWith(newView);
    });

    // Hiring Pool table
    const tblHire = root.querySelector('#tbl-hire');
    tblHire.innerHTML = gs.applicants.map(a=>`
      <tr>
        <td>${a.name}</td>
        <td>${a.skill}</td>
        <td>$${a.wage}</td>
        <td><button class="btn hire" data-id="${a.id}">Hire</button></td>
      </tr>
    `).join('');
    tblHire.querySelectorAll('.hire').forEach(btn=>{
      btn.addEventListener('click', e=>{
        State.hire(Number(e.currentTarget.dataset.id));
        const newView = viewRoster(gs, onNext); root.replaceWith(newView);
      });
    });

    // Vein Status table
    const tblVeins = root.querySelector('#tbl-veins');
    const assignedByVein = new Map();
    gs.assignments.forEach(a=>{ if(!assignedByVein.has(a.veinId)) assignedByVein.set(a.veinId, []); assignedByVein.get(a.veinId).push(a.staffId); });
    const workerChip = (sid) => {
      const s = gs.staff.find(x=>x.id===sid);
      return s ? `<span class="pill" data-sid="${sid}">${s.name} <button class="btn" data-unassign="${sid}" title="Remove" style="padding:2px 6px; margin-left:6px">×</button></span>` : '';
    };
    tblVeins.innerHTML = gs.veins.map(v=>`
      <tr>
        <td>${v.id}</td>
        <td>${v.mineral}</td>
        <td>${Math.round(v.richness*100)}%</td>
        <td>${v.depth}</td>
        <td>${Math.round(v.hazard*100)}%</td>
        <td>${(assignedByVein.get(v.id)||[]).map(workerChip).join(' ') || '-'}</td>
      </tr>
    `).join('');
    tblVeins.querySelectorAll('button[data-unassign]').forEach(btn=>{
      btn.addEventListener('click', e=>{
        State.unassign(Number(e.currentTarget.dataset.unassign));
        const newView = viewRoster(gs, onNext); root.replaceWith(newView);
      });
    });
  
    root.querySelector('#btn-next').addEventListener('click', onNext);
    const tabStaff = root.querySelector('#tab-staff');
    if (tabStaff) tabStaff.addEventListener('click', (e)=>{ e.preventDefault(); if (window.navigateTo) window.navigateTo(Phase.STAFF); });
    return root;
  }