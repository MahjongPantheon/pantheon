export function isNicknameTaken(err: unknown) {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    err.code === 'already_exists' &&
    'msg' in err &&
    err.msg === 'Nickname is already taken'
  );
}
