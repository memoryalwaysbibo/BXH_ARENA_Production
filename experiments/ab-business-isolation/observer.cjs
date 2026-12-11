'use strict';

// Offline observer adapter for already-confirmed source projection events.
// A stream is scoped to one room and one observer generation. This is a view
// lifecycle utility, not a Firestore authorization or subscription transport.
function createObserver(deliver){
 let generation=0,room=null,active=false;
 return {
  attach(nextRoom){
   if(typeof nextRoom!=='string'||!nextRoom)throw Error('invalid-room');
   const token=++generation;
   room=nextRoom;active=true;
   return function receive(events){
    if(!active||token!==generation||!Array.isArray(events))return {delivered:0,discarded:events?.length||0};
    let delivered=0,discarded=0;
    for(const event of events){
     if(!active||token!==generation||event?.room!==room||event.confirmed!==true||!['A','B'].includes(event.lane)){
      discarded++;continue;
     }
     try{if(deliver(event.lane,structuredClone(event)))delivered++;else discarded++;}catch{discarded++;}
    }
    return {delivered,discarded};
   };
  },
  detach(){active=false;room=null;generation++;}
 };
}
module.exports={createObserver};
