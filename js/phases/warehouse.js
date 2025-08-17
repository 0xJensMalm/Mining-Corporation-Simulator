function viewWarehouse(gs, onEndDay){
    const root = document.createElement('section');
    root.className = 'modal sketch';
  
    const price = k => gs.prices[k][gs.prices[k].length-1];
  
    root.innerHTML = `
      <h2>Warehouse & Upgrades</h2>
      <div class="row">
        <div class="col">
          <strong>Storehouse</strong>
          <table class="table mt-8">
            <thead><tr><th>Mineral</th><th>Qty</th><th>Price</th><th>Value</th><th>Sell 25%</th></tr></thead>
            <tbody>
              ${['iron','copper','gold'].map(k=>{
                const qty = gs.storehouse[k]||0, p = price(k), val = qty*p;
                return `<tr>
                  <td>${k}</td><td>${qty}</td><td>$${p}</td><td>$${val}</td>
                  <td><button class="btn sell" data-k="${k}">Sell</button></td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
        <div class="col">
          <strong>Tools Store</strong>
          <div class="mt-8" id="tools-store">
            <table class="table">
              <thead><tr><th>Tool</th><th>Effect</th><th>Stock</th><th>Buy</th></tr></thead>
              <tbody>
                <tr>
                  <td>Pickaxe</td>
                  <td>+8% efficiency</td>
                  <td>${(gs.tools||[]).filter(t=>t.type==='pickaxe').length}</td>
                  <td><button class="btn buy-tool" data-type="pickaxe" data-cost="1000">$1000</button></td>
                </tr>
                <tr>
                  <td ${gs.upgrades.electricity? '':'style="color:#777"'}>Power drill</td>
                  <td ${gs.upgrades.electricity? '':'style="color:#777"'}>+25% (requires electricity)</td>
                  <td ${gs.upgrades.electricity? '':'style="color:#777"'}>${(gs.tools||[]).filter(t=>t.type==='drill').length}</td>
                  <td>
                    ${gs.upgrades.electricity ? '<button class="btn buy-tool" data-type="drill" data-cost="6000">$6000</button>' : '<button class="btn" disabled title="Requires electricity upgrade">$6000</button>'}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <strong class="mt-16" style="display:block">Upgrades</strong>
          <div class="mt-8" id="upgrades">
            ${renderUpgrade('pumps','Pumps', 2200, '', '↓ flooding / hazard')}
            ${renderUpgrade('ventilation','Ventilation', 2400, '', '↓ hazard')}
            ${renderUpgrade('safetyRoutines','Safety routines workshop', 4000, '', '↑ overall safety')}
            ${renderUpgrade('electricity','Electricity', 50000, '', 'Unlock power drills • ↑ safety')}
          </div>
          <strong class="mt-16" style="display:block">Risk Overview</strong>
          <table class="table mt-8">
            <thead><tr><th>Risk</th><th>Chance</th><th>Notes</th></tr></thead>
            <tbody>
              ${(()=>{
                const safety = (gs.mineSafety||60)/100;
                const baseVent = Math.max(0, 0.25 - (gs.upgrades.ventilation||0)*0.08);
                const baseFlood = Math.max(0, 0.20 - (gs.upgrades.pumps||0)*0.06);
                const routines = (gs.upgrades.safetyRoutines||0) * 0.06;
                const electricity = (gs.upgrades.electricity||0) * 0.03;
                const pneumonia = Math.round((Math.max(0, baseVent - electricity)*(1-safety))*100);
                const falling = Math.round((Math.max(0, 0.18 - routines - electricity)*(1-safety))*100);
                const sprain = Math.round((Math.max(0, 0.12 - routines)*(1-safety))*100);
                return `
                  <tr><td>Pneumonia (ventilation)</td><td>${pneumonia}%</td><td>Mitigated by ventilation</td></tr>
                  <tr><td>Falling rock</td><td>${falling}%</td><td>Reduced by routines/electricity</td></tr>
                  <tr><td>Slip / sprain</td><td>${sprain}%</td><td>General safety routines</td></tr>
                `;
              })()}
            </tbody>
          </table>
        </div>
      </div>
  
      <div class="actions">
        <button class="btn btn-ghost" id="btn-end">End Day →</button>
      </div>
    `;
  
    function renderUpgrade(key, title, cost, img, effect){
      const lvl = (gs.upgrades[key]||0);
      const imgTag = '';
      return `
        <div style="margin-bottom:12px; padding-bottom:10px; border-bottom:1px dotted #cfc7b6">
          ${imgTag}
          <div style="display:flex; justify-content:space-between; align-items:center; gap:12px">
            <div>
              <div><strong>${title}</strong> (lvl ${lvl})</div>
              <div class="small">${effect}</div>
            </div>
            <button class="btn buy" data-k="${key}" data-cost="${cost}">Buy $${cost}</button>
          </div>
        </div>
      `;
    }
  
    root.querySelectorAll('.sell').forEach(btn=>{
      btn.addEventListener('click', e=>{
        const k = e.currentTarget.dataset.k;
        const qty = Math.floor((gs.storehouse[k]||0) * 0.25);
        const rev = qty * price(k);
        gs.storehouse[k] -= qty;
        gs.cash += rev;
        // re-render
        const newView = viewWarehouse(gs, onEndDay);
        root.replaceWith(newView);
        updateHeader(gs);
      });
    });
  
    root.querySelectorAll('.buy').forEach(btn=>{
      btn.addEventListener('click', e=>{
        const key = e.currentTarget.dataset.k;
        const cost = Number(e.currentTarget.dataset.cost);
        if (State.buyUpgrade(key, cost)){
          const newView = viewWarehouse(gs, onEndDay);
          root.replaceWith(newView);
          updateHeader(gs);
        } else {
          alert("Not enough cash.");
        }
      });
    });

    root.querySelectorAll('.buy-tool').forEach(btn=>{
      btn.addEventListener('click', e=>{
        const type = e.currentTarget.dataset.type;
        const cost = Number(e.currentTarget.dataset.cost);
        if (State.buyTool(type, cost)){
          const newView = viewWarehouse(gs, onEndDay);
          root.replaceWith(newView);
          updateHeader(gs);
        } else {
          alert('Not enough cash or unavailable.');
        }
      });
    });
  
    root.querySelector('#btn-end').addEventListener('click', ()=>{
      onEndDay();
    });
  
    return root;
  }