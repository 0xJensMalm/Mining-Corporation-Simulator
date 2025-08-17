// Simple shift simulation
function simulateShift(gs){
    const durationTicks = 30; // short sim
    let iron=0, copper=0, gold=0;
    let wages = 0;
    let accidents = [];
  
    const logs = [];
    const veinById = new Map(gs.veins.map(v => [v.id, v]));
    const staffById = new Map(gs.staff.map(s => [s.id, s]));
  
    // wages
    gs.assignments.forEach(a => { const s = staffById.get(a.staffId); wages += (s?.wage||0); });
  
    for (let t=0; t<durationTicks; t++){
      gs.assignments.forEach(a => {
        const s = staffById.get(a.staffId); if (!s || s.injured) return;
        const v = veinById.get(a.veinId); if (!v) return;
  
        const skill = s.skill/100;
        const assigned = gs.toolAssignments && gs.toolAssignments[s.id];
        const toolBonus = assigned ? assigned.efficiency : 0;
        // Efficiency derived from health and morale
        const eff = ( (s.efficiency||80)/100 ) * ((s.health||100)/100) * ((gs.morale||70)/100);
        const fatiguePenalty = 0; // replaced by efficiency
        // Weather efficiency penalty based on temperature (22°C baseline → 0, 50°C → 50%)
        const temp = gs.temperatureC || 22;
        const tempPenalty = Math.max(0, Math.min(1, (temp - 22) / (50 - 22))) * 0.5; // up to 50%
        const typePenalty = gs.weatherType === "Heat wave" ? 0.10 : 0; // small additional pressure
        const weatherPenalty = tempPenalty + typePenalty;
        const base = 0.5*skill + 0.4*v.richness + toolBonus + 0.2*eff - weatherPenalty - v.depth*0.03;
        const prod = Math.max(0, base + (Math.random()-0.5)*0.05); // small noise
  
        if (v.mineral === "iron") iron += prod*6;
        if (v.mineral === "copper") copper += prod*4;
        if (v.mineral === "gold") gold += prod*0.8;
  
        // hazard
        const vent = (gs.upgrades.ventilation||0)*0.08;
        const pumps = (gs.upgrades.pumps||0)*0.05;
        const hazard = Math.max(0, v.hazard + v.depth*0.04 - vent - pumps);
        // Adjust mine safety by weather type
        let safety = (gs.mineSafety||60)/100;
        if (gs.weatherType === "Rain") safety *= 0.9; // -10%
        if (gs.weatherType === "Heavy rain") safety *= 0.7; // -30%
        const baseRisk = 0.01 + hazard*0.015 * (1 - safety); // reduced baseline risk
        if (Math.random() < baseRisk){
          const roll = Math.random();
          let desc = "Minor accident"; let drop = 10;
          if (roll < 0.4) { desc = "Developed pneumonia due to poor ventilation"; drop = 40; }
          else if (roll < 0.75) { desc = "Caught a falling rock to the head"; drop = 30; }
          else if (roll < 0.9) { desc = "Slip and sprain"; drop = 15; }
          accidents.push({ staff:s.name, type: desc });
          s.injured = true;
          s.health = Math.max(0, (s.health||100) - drop);
          logs.push(`Accident: ${s.name} — ${desc} (-${drop}% health)`);
        }
      });
  
      if (t % 6 === 0){
        const total = Math.round(iron+copper+gold);
        logs.push(`Progress… total units ${total}`);
      }
      // Heavy rain flooding fatality check (simple): 20% chance to kill a random worker once per sim
      if (gs.weatherType === 'Heavy rain' && Math.random() < 0.20){
        const alive = gs.staff.filter(s=>!s.injured && (s.health||100) > 0);
        if (alive.length){
          const victim = alive[Math.floor(Math.random()*alive.length)];
          victim.health = 0; victim.injured = true;
          accidents.push({ staff:victim.name, type:'Flooding fatality' });
          logs.push(`Accident: ${victim.name} — Flooding fatality`);
        }
      }
    }
  
    // apply fatigue and pay wages
    gs.staff.forEach(s => { if (!s.injured) s.fatigue = Math.min(100, s.fatigue + 12); });
    const price = k => gs.prices[k][gs.prices[k].length-1];
    const revenue = Math.round(iron*price("iron") + copper*price("copper") + gold*price("gold"));
    gs.storehouse.iron += Math.round(iron);
    gs.storehouse.copper += Math.round(copper);
    gs.storehouse.gold += Math.round(gold);
    gs.cash += -wages; // selling happens in warehouse phase
  
    const report = {
      produced: { iron: Math.round(iron), copper: Math.round(copper), gold: Math.round(gold) },
      wages: Math.round(wages),
      accidents,
      logs
    };
    gs.lastShift = report;
    return report;
  }