'use strict';
// Independent source entrypoint; does not replace any existing function.
const {initializeApp}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
const {onCall,HttpsError}=require('firebase-functions/v2/https');
const {createRecoveryBinding}=require('./registration-flow-v2/backend/prestart-recovery-binding.cjs');
initializeApp();
exports.registrationPrestartRecoveryV1=createRecoveryBinding({db:getFirestore(),onCall,HttpsError});
