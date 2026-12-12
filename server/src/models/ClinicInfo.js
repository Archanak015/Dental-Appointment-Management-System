const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const ClinicInfo = sequelize.define(
    'ClinicInfo',
    {
      openTime: {
        type: DataTypes.STRING(30),
        allowNull: false,
      },
      closeTime: {
        type: DataTypes.STRING(30),
        allowNull: false,
      },
      days: {
        type: DataTypes.STRING(60),
        allowNull: false,
      },
      address: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      contactPhone: {
        type: DataTypes.STRING(30),
        allowNull: false,
      },
      contactEmail: {
        type: DataTypes.STRING(150),
        allowNull: false,
      },
    },
    {
      timestamps: true,
    }
  );

  return ClinicInfo;
};
