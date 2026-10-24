const PASSWORD_RULE_MESSAGE =
  'La contraseña debe tener entre 10 y 18 caracteres e incluir al menos una mayúscula, un número y un símbolo.';

const validatePassword = (password) => {
  if (typeof password !== 'string') return false;
  const length = Array.from(password).length;

  return length >= 10 &&
    length <= 18 &&
    /[A-Z]/.test(password) &&
    /\d/.test(password) &&
    /[^A-Za-z0-9\s]/.test(password);
};

module.exports = { validatePassword, PASSWORD_RULE_MESSAGE };
