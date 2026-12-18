// The settings field accepts a profile URL or a handle.
export function instagramHandle(value?: string) {
  const handle = value
    ?.trim()
    .replace(/^(?:https?:\/\/)?(?:www\.)?instagram\.com\//i, '')
    .replace(/^@/, '')
    .split(/[/?#]/)[0];
  return handle && /^[a-z0-9._]+$/i.test(handle) ? handle : undefined;
}

export function emailDraft(recipient: string, subject: string, message: string, name: string, reply: string) {
  const body = [message, '', name, reply].join('\r\n');
  return (
    'mailto:' + recipient + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body)
  );
}
