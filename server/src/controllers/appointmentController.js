const { Appointment, User } = require('../models');
const { AppError, asyncHandler } = require('../middlewares/errorHandler');
const { sendSms } = require('../services/smsService');
const logger = require('../config/logger');

async function notifyPatient(phone, smsBody, baseMessage, smsSentMessage) {
  try {
    const sms = await sendSms(phone, smsBody);
    return sms.sent ? smsSentMessage : baseMessage;
  } catch (error) {
    logger.warn('Failed to send appointment SMS notification', { error: error.message });
    return `${baseMessage} (SMS Failed)`;
  }
}

function assertOwnerOrAdmin(req, appointment) {
  if (req.user.role === 'admin') return;
  if (Number(appointment.UserId) !== Number(req.user.id)) {
    throw new AppError(403, 'You do not have permission to modify this appointment', 'FORBIDDEN');
  }
}

const bookAppointment = asyncHandler(async (req, res) => {
  const { date, service, UserId, totalSittings } = req.body;
  if (req.user.role !== 'admin' && Number(UserId) !== Number(req.user.id)) {
    throw new AppError(403, 'Cannot book appointments for another user', 'FORBIDDEN');
  }

  const appt = await Appointment.create({
    date,
    service,
    UserId,
    totalSittings: totalSittings || 1,
  });

  return res.json(appt);
});

const getMyAppointments = asyncHandler(async (req, res) => {
  const list = await Appointment.findAll({
    where: { UserId: req.params.userId },
    order: [['createdAt', 'DESC']],
  });
  return res.json(list);
});

const getAllAppointments = asyncHandler(async (req, res) => {
  const list = await Appointment.findAll({
    include: User,
    order: [
      ['date', 'ASC'],
      ['time', 'ASC'],
    ],
  });
  return res.json(list);
});

const acceptAppointment = asyncHandler(async (req, res) => {
  const { time } = req.body;
  const appt = await Appointment.findByPk(req.params.id, { include: User });
  if (!appt) {
    throw new AppError(404, 'Not Found', 'APPOINTMENT_NOT_FOUND');
  }

  appt.status = 'confirmed';
  appt.time = time;
  await appt.save();

  const message = await notifyPatient(
    appt.User?.phone,
    `Hello ${appt.User?.username || 'Patient'}, appointment confirmed for ${appt.service} on ${appt.date} at ${time}.`,
    'Confirmed',
    'Confirmed & SMS Sent'
  );

  return res.json({ message });
});

const completeAppointment = asyncHandler(async (req, res) => {
  const appt = await Appointment.findByPk(req.params.id, { include: User });
  if (!appt) {
    throw new AppError(404, 'Not Found', 'APPOINTMENT_NOT_FOUND');
  }

  appt.status = 'completed';
  await appt.save();

  const message = await notifyPatient(
    appt.User?.phone,
    `Your appointment for ${appt.service} on ${appt.date} is complete. Thank you for choosing Amrutha Dental Clinic.`,
    'Completed',
    'Completed & SMS Sent'
  );

  return res.json({ message });
});

const completeSitting = asyncHandler(async (req, res) => {
  const { nextDate, nextTime } = req.body;
  const appt = await Appointment.findByPk(req.params.id, { include: User });
  if (!appt) {
    throw new AppError(404, 'Not Found', 'APPOINTMENT_NOT_FOUND');
  }

  const nextSittingCount = appt.currentSitting + 1;

  if (nextSittingCount < appt.totalSittings) {
    if (!nextDate || !nextTime) {
      throw new AppError(
        400,
        'nextDate and nextTime are required for remaining sittings',
        'NEXT_SITTING_REQUIRED'
      );
    }
    appt.currentSitting = nextSittingCount;
    appt.date = nextDate;
    appt.time = nextTime;
    appt.status = 'confirmed';
    await appt.save();

    const message = await notifyPatient(
      appt.User?.phone,
      `Sitting ${appt.currentSitting} for ${appt.service} is done. Next sitting: ${nextDate} at ${nextTime}.`,
      'Sitting Updated',
      'Sitting Updated & SMS Sent'
    );

    return res.json({ message });
  }

  appt.currentSitting = nextSittingCount;
  appt.status = 'completed';
  await appt.save();

  const message = await notifyPatient(
    appt.User?.phone,
    `Treatment for ${appt.service} is fully completed! Thank you for choosing Amrutha Dental Clinic.`,
    'Treatment Completed',
    'Treatment Completed & Final SMS Sent'
  );

  return res.json({ message });
});

const declineAppointment = asyncHandler(async (req, res) => {
  const appt = await Appointment.findByPk(req.params.id, { include: User });
  if (!appt) {
    throw new AppError(404, 'Not found', 'APPOINTMENT_NOT_FOUND');
  }
  assertOwnerOrAdmin(req, appt);

  appt.status = 'cancelled';
  await appt.save();

  const message = await notifyPatient(
    appt.User?.phone,
    `Appointment on ${appt.date} has been CANCELLED.`,
    'Cancelled',
    'Cancelled & SMS Sent'
  );

  return res.json({ message });
});

const deleteAppointment = asyncHandler(async (req, res) => {
  const appt = await Appointment.findByPk(req.params.id);
  if (!appt) {
    return res.json({ message: 'Not Found' });
  }
  assertOwnerOrAdmin(req, appt);

  await appt.destroy();
  return res.json({ message: 'Deleted' });
});

const submitFeedback = asyncHandler(async (req, res) => {
  const appt = await Appointment.findByPk(req.params.id);
  if (!appt) {
    throw new AppError(404, 'Appointment not found', 'APPOINTMENT_NOT_FOUND');
  }
  assertOwnerOrAdmin(req, appt);

  appt.rating = req.body.rating;
  appt.review = req.body.review || '';
  await appt.save();

  return res.json({ message: 'Feedback Submitted' });
});

const updateFeedbackVisibility = asyncHandler(async (req, res) => {
  const appt = await Appointment.findByPk(req.params.id);
  if (!appt) {
    throw new AppError(404, 'Appointment not found', 'APPOINTMENT_NOT_FOUND');
  }

  appt.isVisible = Boolean(req.body.isVisible);
  await appt.save();

  return res.json({ message: 'Visibility Updated' });
});

module.exports = {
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
};
