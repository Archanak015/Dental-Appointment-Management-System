const { sequelize } = require('../config/database');
const defineUser = require('./User');
const defineAppointment = require('./Appointment');
const defineClinicInfo = require('./ClinicInfo');

const User = defineUser(sequelize);
const Appointment = defineAppointment(sequelize);
const ClinicInfo = defineClinicInfo(sequelize);

User.hasMany(Appointment, {
  foreignKey: { name: 'UserId', allowNull: false },
  onDelete: 'CASCADE',
  onUpdate: 'CASCADE',
});

Appointment.belongsTo(User, {
  foreignKey: { name: 'UserId', allowNull: false },
  onDelete: 'CASCADE',
  onUpdate: 'CASCADE',
});

module.exports = {
  sequelize,
  User,
  Appointment,
  ClinicInfo,
};
