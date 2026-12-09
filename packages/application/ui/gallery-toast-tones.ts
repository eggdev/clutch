/** The gallery's toast tones: the copy both hosts raise, and the upload the promise toast waits on. */
export const toastToneCopy = {
  saved: { title: 'Draft saved', description: 'Everyone on the team sees the new version.' },
  failed: { title: 'Upload failed', description: 'The file is over 25 MB. Pick a smaller one.' },
  uploading: { title: 'Uploading report.pdf' },
  uploaded: (name: string) => ({ title: `${name} uploaded`, description: 'Shared with the team.' }),
  refused: { title: 'Upload stopped', description: 'The connection dropped. Try again.' },
};

/** A gallery simulator: an upload that settles after a second and a half. */
export const simulatedUpload = () =>
  new Promise<string>((resolve) => {
    setTimeout(() => resolve('report.pdf'), 1500);
  });
