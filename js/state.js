// Single source of truth
const gameState = {
    day: 1,
    cash: 10000,
    reputation: 40,
    morale: 70,
    mineSafety: 60,
    weather: "Clear",
    weatherType: "Clear",
    temperatureC: 22,
    events: [],              // strings for the day
    marketBias: 0,           // -2..+2
    prices: {                // last 7 days including today
      iron: [110,112,111,109,113,115,116],
      copper: [210,208,205,207,209,212,211],
      gold: [980,985,990,992,988,991,996]
    },
    staff: [
      { id:1, name:"Ayo Adebayo",   skill:62, efficiency:85, safety:55, wage:120, injured:false, health:100 },
      { id:2, name:"Elna Korhonen", skill:70, efficiency:88, safety:60, wage:130, injured:false, health:100 },
      { id:3, name:"Mika Tanaka",   skill:52, efficiency:80, safety:58, wage:110, injured:false, health:100 }
    ],
    applicants: [
        { id:1, name:"Jack Tornly",   skill:100, efficiency:100, safety:55, wage:420, injured:false, health:100 },
        { id:2, name:"Demo Donato", skill:70, efficiency:88, safety:60, wage:130, injured:false, health:100 },
        { id:3, name:"Sven Svensson",   skill:20, efficiency:33, safety:10, wage:42, injured:false, health:42 }
    ],
    veins: [
      { id:"V-A2", mineral:"copper", richness:0.74, depth:2, hazard:0.31 },
      { id:"V-B1", mineral:"iron",   richness:0.61, depth:1, hazard:0.20 },
      { id:"V-C3", mineral:"gold",   richness:0.40, depth:3, hazard:0.45 }
    ],
    assignments: [], // {staffId, veinId}
    upgrades: { pumps:1, ventilation:0, electricity:0, safetyRoutines:0 },
    tools: [
      { id:'T-1', type:'pickaxe', efficiency:0.08 },
      { id:'T-2', type:'pickaxe', efficiency:0.08 },
      { id:'T-3', type:'pickaxe', efficiency:0.08 }
    ],
    toolAssignments: {}, // { [staffId]: { toolId, efficiency } }
    storehouse: { iron:120, copper:340, gold:5 },
    lastShift: null // populated by simulation
  };
  
  // Helpers to mutate state
  const State = {
    nextDay() {
      gameState.day += 1;
      // recover some health; recalc efficiency baseline
      gameState.staff.forEach(s => {
        s.health = Math.min(100, (s.health||100) + 4);
        s.efficiency = Math.round( (0.5*(s.skill||50)) + 0.5*((gameState.morale||60)) );
      });
      // weather simple cycle
      const roll = Math.random();
      let type = "Clear";
      if (roll < 0.60) type = "Clear";
      else if (roll < 0.70) type = "Heat wave";
      else if (roll < 0.95) type = "Rain";
      else type = "Heavy rain";
      gameState.weatherType = type;
      gameState.weather = type;
      // temperature by type
      if (type === "Heat wave") gameState.temperatureC = Math.round(35 + Math.random()*15); // 35..50
      else if (type === "Heavy rain") gameState.temperatureC = Math.round(15 + Math.random()*7); // 15..22
      else if (type === "Rain") gameState.temperatureC = Math.round(18 + Math.random()*7); // 18..25
      else gameState.temperatureC = Math.round(18 + Math.random()*10); // 18..28
      // roll small event text (optional)
      gameState.events = [];
      if (Math.random() < 0.3) gameState.events.push("Rail congestion (shipments slower)");
      if (Math.random() < 0.25) gameState.events.push("Local buyer offers +3% on copper");
      // drift prices
      for (const k of Object.keys(gameState.prices)) {
        const arr = gameState.prices[k];
        const prev = arr[arr.length-1];
        const next = Math.max(1, prev * (1 + (Math.random()-0.5)*0.04)); // ±2%
        arr.push(Math.round(next));
        while (arr.length > 7) arr.shift();
      }
      // clear per-day fields
      gameState.assignments = [];
      gameState.lastShift = null;
      gameState.toolAssignments = {};
    },
  
    hire(applicantId){
      const idx = gameState.applicants.findIndex(a => a.id === applicantId);
      if (idx >= 0) {
        const a = gameState.applicants.splice(idx,1)[0];
        const newId = Math.max(...gameState.staff.map(s=>s.id)) + 1;
        gameState.staff.push({ id:newId, name:a.name, skill:a.skill, efficiency: Math.round(0.5*a.skill + 0.5*gameState.morale), safety:50, wage:a.wage, injured:false, health:100 });
      }
    },
  
    assign(staffId, veinId){
      const i = gameState.assignments.findIndex(a => a.staffId === staffId);
      if (i >= 0) gameState.assignments[i].veinId = veinId;
      else gameState.assignments.push({ staffId, veinId });
    },
    
    unassign(staffId){
      const i = gameState.assignments.findIndex(a => a.staffId === staffId);
      if (i >= 0) gameState.assignments.splice(i,1);
    },
  
    buyUpgrade(key, cost){
      if (gameState.cash >= cost){
        gameState.upgrades[key] = (gameState.upgrades[key]||0) + 1;
        gameState.cash -= cost;
        // side-effects
        if (key === 'safetyRoutines') {
          gameState.mineSafety = Math.min(100, (gameState.mineSafety||60) + 5);
        }
        if (key === 'electricity') {
          gameState.mineSafety = Math.min(100, (gameState.mineSafety||60) + 3);
        }
        return true;
      }
      return false;
    },

    buyTool(type, cost){
      if (gameState.cash < cost) return false;
      // Allow drill only if electricity is unlocked
      if (type === 'drill' && !(gameState.upgrades.electricity > 0)) return false;
      if (!(type === 'pickaxe' || type === 'drill')) return false;
      const nextId = 'T-' + String((gameState.tools?.length || 0) + 1);
      const efficiency = type === 'pickaxe' ? 0.08 : 0.25;
      gameState.tools.push({ id: nextId, type, efficiency });
      gameState.cash -= cost;
      return true;
    },

    getAutoToolAssignment(){
      let assignedStaff = gameState.assignments
        .map(a => gameState.staff.find(s => s.id === a.staffId))
        .filter(Boolean)
        .sort((a,b) => b.skill - a.skill);
      // Fallback: if no assignments yet, assign tools by overall skill order
      if (assignedStaff.length === 0) {
        assignedStaff = gameState.staff.slice().sort((a,b)=> b.skill - a.skill);
      }
      const toolsSorted = (gameState.tools || []).slice().sort((a,b) => b.efficiency - a.efficiency);
      const map = {};
      for (let i=0; i<assignedStaff.length; i++){
        const s = assignedStaff[i];
        const tool = toolsSorted[i];
        if (tool) map[s.id] = { toolId: tool.id, efficiency: tool.efficiency };
      }
      return map;
    },

    autoAssignTools(){
      gameState.toolAssignments = State.getAutoToolAssignment();
    }
  };