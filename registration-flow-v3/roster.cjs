'use strict';
const {projectRoster, projectTeams, publicPlayers} = require('../qr-checkin/backend/overlays/registration-roster-core.js');
function readRuntime(value) {
  let state;
  try { state = JSON.parse(value); } catch { throw Error('corrupt-state'); }
  if (!state?.meta || !Array.isArray(state.players) || !Array.isArray(state.matches)) throw Error('corrupt-state');
  return state;
}
function project(room, publicRoom, rows, now) {
  const state = readRuntime(room.data);
  const mirror = readRuntime(publicRoom.bracketView);
  if (state.startedAt || state.bracketSize || state.matches.length || mirror.matches.length ||
      state.meta.eventCancelled || ['completed','archived'].includes(state.archiveStatus)) throw Error('bracket-locked');
  const team=state.meta.battleMode==='team';
  if ([room.battleMode,publicRoom.battleMode,mirror.meta.battleMode].some(mode=>(mode==='team')!==team) ||
      rows.some(row=>(row.registrationKind==='team')!==team) ||
      (team&&rows.some(row=>!Array.isArray(row.teamMembers)||row.teamMembers.length!==state.meta.teamSize)) ||
      state.players.some(p => p.source !== 'online') || state.waitlistPlayers?.length ||
      room.waitlistEnabled || room.registrationSelection || publicRoom.registrationSelection)
    throw Error('registration-mode-not-supported');
  const players = projectRoster(state.players, rows, state.meta.checkinRequired === true);
  const teams=team?projectTeams(rows):[];
  const publicTeams=teams.map(({id,name,memberPlayerIds})=>({id,name,memberPlayerIds}));
  const revision = Number(state.registrationRosterRevision || 0) + 1;
  if (!Number.isSafeInteger(revision)) throw Error('revision-exhausted');
  return {
    privatePatch: {data: JSON.stringify({...state, players, ...(team?{teams}:{}), registrationRosterRevision:revision, updatedAt:now})},
    publicPatch: {bracketView: JSON.stringify({...mirror, players:publicPlayers(players), ...(team?{teams:publicTeams}:{}), registrationRosterRevision:revision, updatedAt:now})}
  };
}
module.exports = {project};
