const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const User = sequelize.define(
    'User',
    {
      username: {
        type: DataTypes.STRING(100),
        allowNull: false,
        validate: {
          notEmpty: true,
          len: [2, 100],
        },
      },
      phone: {
        type: DataTypes.STRING(20),
        allowNull: false,
        unique: true,
        validate: {
          notEmpty: true,
        },
      },
      email: {
        type: DataTypes.STRING(150),
        allowNull: true,
        validate: {
          isValidEmail(value) {
            if (value !== null && value !== undefined && value !== '') {
              const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
              if (!emailRegex.test(value)) {
                throw new Error('Invalid email address');
              }
            }
          },
        },
      },
      age: {
        type: DataTypes.STRING(10),
        allowNull: true,
      },
      role: {
        type: DataTypes.ENUM('patient', 'admin'),
        allowNull: false,
        defaultValue: 'patient',
      },
      passwordHash: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
    },
    {
      timestamps: true,
      indexes: [
        { unique: true, fields: ['phone'] },
        { fields: ['role'] },
      ],
    }
  );

  User.prototype.toJSON = function toJSON() {
    const values = { ...this.get() };
    delete values.passwordHash;
    return values;
  };

  return User;
};
