import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useToast } from '../../../context/toast';
import { removeOwnPicture, uploadOwnPicture } from '../../../lib/api/authApi';
import { getApiErrorMessage } from '../../../lib/api/errors';
import { useAuthStore } from '../../../store/authStore';
import { NOT_A_PHOTO, PHOTO_ACCEPT, squarePhoto } from '../lib/profilePhoto';

/** Suite spec 0021, AC-1 to AC-3: upload, change or remove your photo. */
export function PhotoButtons() {
  const { showToast } = useToast();
  const picture = useAuthStore((state) => state.picture);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<'upload' | 'remove' | null>(null);

  const save = async (kind: 'upload' | 'remove', action: () => Promise<string | null>, done: string, failed: string) => {
    setBusy(kind);
    try {
      useAuthStore.setState({ picture: await action() });
      showToast(done, 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err, failed), 'error');
    } finally {
      setBusy(null);
    }
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    let photo: File;
    try {
      photo = await squarePhoto(file);
    } catch {
      showToast(NOT_A_PHOTO, 'error');
      return;
    }
    await save('upload', () => uploadOwnPicture(photo), 'Your photo is saved.', 'We couldn’t save your photo. Try again.');
  };

  return (
    <div className="flex flex-wrap gap-2">
      <input
        ref={input}
        type="file"
        accept={PHOTO_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          void upload(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
      <Button
        variant="outline"
        size="sm"
        className="max-sm:h-11"
        loading={busy === 'upload'}
        disabled={busy !== null}
        onClick={() => input.current?.click()}
      >
        {picture ? 'Change photo' : 'Upload photo'}
      </Button>
      {picture && (
        <Button
          variant="destructive"
          size="sm"
          className="max-sm:h-11"
          loading={busy === 'remove'}
          disabled={busy !== null}
          onClick={() => void save('remove', removeOwnPicture, 'Your photo is removed.', 'We couldn’t remove your photo. Try again.')}
        >
          Remove photo
        </Button>
      )}
    </div>
  );
}
