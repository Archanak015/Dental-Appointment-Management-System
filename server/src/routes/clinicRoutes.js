const express = require('express');
const {
  getClinicInfo,
  updateClinicInfo,
  getPublicReviews,
} = require('../controllers/clinicController');
const { authenticate, requireRole } = require('../middlewares/auth');
const { validate, schemas } = require('../middlewares/validate');

const router = express.Router();

router.get('/info', getClinicInfo);
router.put('/info', authenticate, requireRole('admin'), validate(schemas.updateClinicInfo), updateClinicInfo);
router.get('/reviews', getPublicReviews);

module.exports = router;
