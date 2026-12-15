'use strict';

function boundMode(code, room, pub, state, mirror) {
  const mode = room.ladderMode;
  return (mode === 'ranked' || (mode === 'general' && /^PTN-[A-Z0-9]{6}$/.test(code) &&
    room.ptnSettlementVersion === 1 && pub.ptnSettlementVersion === 1)) &&
    [pub, state.meta, mirror.meta].every(part => part?.ladderMode === mode);
}

function awaitingLastMatch(state) {
  return state.meta?.ladderMode === 'general' && state.championId &&
    state.matches?.some(m => !m.isBye && !m.completed);
}

async function finishGeneral({db, tx, code, room, pub, state, mirror, now, operation, confirmed}) {
  if (!confirmed || room.ladderMode !== 'general') return {};
  if (!boundMode(code, room, pub, state, mirror) || room.eventAuthority !== 'ticket' ||
      pub.eventAuthority !== 'ticket' || state.meta.eventAuthority !== 'ticket' || mirror.meta.eventAuthority !== 'ticket' ||
      room.ticketAccessV1?.roomId !== state.id || mirror.id !== state.id || state.cloudCode !== code ||
      mirror.cloudCode !== code || !state.startedAt || mirror.startedAt !== state.startedAt ||
      room.ladderPointsAwarded || state.ladderPointsAwarded || state.testMode) throw Error('ticket-binding-invalid');
  const played = state.matches.filter(match => !match.isBye);
  if (!played.length || played.some(m => !m.completed)) return {};
  const finals = played.filter(m => m.bracket === 'SE');
  const round = Math.max(...finals.map(m => m.round));
  const final = finals.filter(m => m.round === round);
  if (final.length !== 1 || !state.championId || !state.runnerUpId || state.championId === state.runnerUpId ||
      final[0].winnerId !== state.championId || final[0].loserId !== state.runnerUpId) throw Error('bracket-roster-changed');
  const entrants = new Set(played.flatMap(m => [m.a?.playerId, m.b?.playerId]));
  if (state.meta.bronzeMatch && entrants.size >= 3) {
    const bronze = played.filter(m => m.bracket === 'BZ');
    const places = [state.championId, state.runnerUpId, state.thirdId];
    if (entrants.size >= 4) {
      places.push(state.fourthId);
      if (bronze.length !== 1 || bronze[0].winnerId !== state.thirdId || bronze[0].loserId !== state.fourthId)
        throw Error('bracket-roster-changed');
    }
    if (places.some(id => !entrants.has(id)) || new Set(places).size !== places.length) throw Error('bracket-roster-changed');
  }
  const ticketId = room.ticketAccessV1.ticketId;
  const ticket = (await tx.get(db.doc('commerceTickets/'+ticketId))).data();
  if (ticket?.id !== ticketId || ticket.ptnLadderMode !== 'general' || ticket.status !== 'consumed' ||
      ticket.ownerUid !== room.ownerUid || ticket.boundRoomCode !== code || ticket.boundRoomId !== state.id ||
      ticket.usedAt !== state.startedAt) throw Error('ticket-binding-invalid');
  const result = {archiveStatus:'completed', completedAt:now, archivedAt:now, settlementPhase:'completed',
    settlementRoute:'no-ladder', settlementCompletedAt:now, ladderPointsAwarded:false,
    ladderSettlementStatus:'not-awarded', ladderNoAwardReason:'general-room'};
  Object.assign(state, result);
  Object.assign(mirror, result);
  tx.create(db.doc('tournaments/'+code+'/operationLog/ptn-general-finish-'+state.id),
    {code,roomId:state.id,ticketId,startedAt:state.startedAt,completedAt:now,scoreOperation:operation.id,
      championId:state.championId,runnerUpId:state.runnerUpId,played:played.length,ladderPointsAwarded:false});
  return {archiveStatus:'completed',tournamentPhase:'done',registrationStatus:'closed',ladderPointsAwarded:false};
}
module.exports = {boundMode, awaitingLastMatch, finishGeneral};
