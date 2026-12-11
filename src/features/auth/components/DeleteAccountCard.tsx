import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { leaveDeletedAccount } from '../../../lib/session/session';
import { DeleteAccountDialog } from './DeleteAccountDialog';

/** The danger zone at the bottom of My profile: delete your own account at once. */
export function DeleteAccountCard() {
  const [dialog, setDialog] = useState({ open: false, session: 0 });

  return (
    <Card className="border-destructive/30">
      <CardHeader>
        <CardTitle className="text-group text-destructive">Delete account</CardTitle>
        <CardDescription>Close your WeLinc account in every system and erase your personal data.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-body text-muted-foreground">It happens at once and can’t be undone.</p>
        <Button
          variant="destructive"
          className="w-full sm:w-auto"
          onClick={() => setDialog((current) => ({ open: true, session: current.session + 1 }))}
        >
          Delete account
        </Button>
      </CardContent>

      <DeleteAccountDialog
        key={dialog.session}
        open={dialog.open}
        onOpenChange={(open) => setDialog((current) => ({ ...current, open }))}
        onDeleted={leaveDeletedAccount}
      />
    </Card>
  );
}
