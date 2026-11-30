'use strict';
const {initializeApp,getApps}=require('firebase-admin/app');
const {getFirestore,FieldValue,Timestamp}=require('firebase-admin/firestore');
const {onCall,HttpsError}=require('firebase-functions/v2/https');
const {createExchangeBinding}=require('./registration-promotion/functions/exchange-binding.cjs');
if(!getApps().length)initializeApp();
exports.registrationExchangeV1=createExchangeBinding({db:getFirestore(),FieldValue,Timestamp,onCall,HttpsError});
