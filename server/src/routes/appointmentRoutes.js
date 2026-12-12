const express = require('express');
const {
  bookAppointment,
  getMyAppointments,
  getAllAppointments,
  acceptAppointment,
  completeAppointment,
  completeSitting,
  declineAppointment,
  deleteAppointment,
  submitFeedback,
  updateFeedbackVisibility,
} = require('../controllers/appointmentController');
const { authenticate, requireRole, requireSelfOrAdmin } = require('../middlewares/auth');
const { validate, schemas } = require('../middlewares/validate');

const router = express.Router();

router.post('/book', authenticate, validate(schemas.bookAppointment), bookAppointment);
router.get('/my-appointments/:userId', authenticate, requireSelfOrAdmin('userId'), getMyAppointments);
router.get('/appointments', authenticate, requireRole('admin'), getAllAppointments);

router.put('/accept/:id', authenticate, requireRole('admin'), validate(schemas.acceptAppointment), acceptAppointment);
router.put('/complete/:id', authenticate, requireRole('admin'), completeAppointment);
router.put('/complete-sitting/:id', authenticate, requireRole('admin'), validate(schemas.completeSitting), completeSitting);
router.put('/decline/:id', authenticate, declineAppointment);
router.delete('/appointment/:id', authenticate, deleteAppointment);

router.put('/feedback/:id', authenticate, validate(schemas.submitFeedback), submitFeedback);
router.put(
  '/feedback-visibility/:id',
  authenticate,
  requireRole('admin'),
  validate(schemas.feedbackVisibility),
  updateFeedbackVisibility
);

module.exports = router;
