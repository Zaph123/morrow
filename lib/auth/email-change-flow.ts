export const EMAIL_CHANGE_INTERMEDIATE_MESSAGE =
  "Confirmation link accepted. Please proceed to confirm link sent to the other email";

export type EmailChangeUserState = {
  id: string;
  email?: string | null;
  new_email?: string | null;
};

export function isEmailChangeFlow(flow: string | null, type: string | null) {
  return flow === "email-change" || type === "email_change";
}

export function isVerifiedEmailChangeIntermediate(input: {
  flow: string | null;
  type?: string | null;
  message: string | null;
  user: EmailChangeUserState | null;
}) {
  return (
    isEmailChangeFlow(input.flow, input.type ?? null) &&
    input.message === EMAIL_CHANGE_INTERMEDIATE_MESSAGE &&
    Boolean(input.user?.id && input.user.email && input.user.new_email)
  );
}

export function isVerifiedEmailChangeCompletion(input: {
  flow: string | null;
  type: string | null;
  credentialExchanged: boolean;
  beforeUser: EmailChangeUserState | null;
  user: EmailChangeUserState | null;
}) {
  if (
    !isEmailChangeFlow(input.flow, input.type) ||
    !input.credentialExchanged ||
    !input.user?.id ||
    input.user.new_email
  ) {
    return false;
  }

  return (
    !input.beforeUser ||
    (input.beforeUser.id === input.user.id && input.beforeUser.email !== input.user.email)
  );
}

export function isVerifiedEmailChangeReconciliation(input: {
  flow: string | null;
  type: string | null;
  beforeUser: EmailChangeUserState | null;
  user: EmailChangeUserState | null;
}) {
  const beforeUser = input.beforeUser;
  const user = input.user;
  if (
    !isEmailChangeFlow(input.flow, input.type) ||
    !beforeUser?.id ||
    beforeUser.id !== user?.id ||
    !beforeUser.new_email ||
    !user.email ||
    user.new_email
  ) {
    return false;
  }

  const normalizeEmail = (email: string) => email.trim().toLowerCase();
  return (
    normalizeEmail(beforeUser.new_email) === normalizeEmail(user.email) &&
    Boolean(beforeUser.email && normalizeEmail(beforeUser.email) !== normalizeEmail(user.email))
  );
}

export function emailChangeErrorMessage(code: string | null) {
  if (code === "otp_expired") {
    return "That confirmation link can’t be used. Request a new email change from Account settings.";
  }
  if (["flow_state_not_found", "bad_code_verifier", "invalid_grant"].includes(code ?? "")) {
    return "We couldn’t verify this email change. Start a new request from Account settings.";
  }
  return "We couldn’t complete this email change. Check Account settings and try again.";
}
