const { ClinicInfo, Appointment, User } = require('../models');
const { asyncHandler } = require('../middlewares/errorHandler');

const getClinicInfo = asyncHandler(async (req, res) => {
  const info = await ClinicInfo.findOne();
  return res.json(info);
});

const updateClinicInfo = asyncHandler(async (req, res) => {
  const info = await ClinicInfo.findOne();
  if (!info) {
    const created = await ClinicInfo.create(req.body);
    return res.json(created);
  }
  await info.update(req.body);
  return res.json(info);
});

const getPublicReviews = asyncHandler(async (req, res) => {
  const reviews = await Appointment.findAll({
    where: { isVisible: true, status: 'completed' },
    include: [{ model: User, attributes: ['username'] }],
    order: [['updatedAt', 'DESC']],
  });
  return res.json(reviews);
});

module.exports = {
  getClinicInfo,
  updateClinicInfo,
  getPublicReviews,
};
