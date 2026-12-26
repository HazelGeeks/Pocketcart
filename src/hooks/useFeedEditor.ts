import React from "react";
import type { FeedPost } from "../services/communityFeed";

type Editor = {
  post: FeedPost | null;
  owner: string | null;
  signingIn: boolean;
  verificationEmail: string | null;
};

// The composer itself retains the photo and text. Keep its identity only through
// the sign-in that it requested, never through a logout or another account.
export default function useFeedEditor(
  userId: string | null, userEmail: string | null, pendingEmail: string | null,
  authOpen: boolean, onSignIn: () => void,
) {
  const [editor, setEditor] = React.useState<Editor | null>(null);
  const expected = editor?.verificationEmail;
  const canResume = editor?.owner === null && editor.signingIn &&
    (!expected || expected === userEmail?.trim().toLowerCase());
  const visible = editor && (editor.owner === userId || canResume) ? editor : null;
  React.useEffect(() => {
    if (!editor) return;
    if (!visible) {
      setEditor(null);
    } else if (editor.owner !== userId) {
      setEditor({ ...editor, owner: userId, signingIn: false, verificationEmail: null });
    } else if (editor.signingIn && !expected) {
      if (pendingEmail) setEditor({ ...editor, verificationEmail: pendingEmail.trim().toLowerCase() });
      else if (!authOpen) setEditor({ ...editor, signingIn: false });
    }
  }, [editor, visible, expected, userId, pendingEmail, authOpen]);
  return {
    composerOpen: visible?.post === null,
    comments: visible?.post ?? null,
    open: (post: FeedPost | null) => setEditor({ post, owner: userId, signingIn: false, verificationEmail: null }),
    close: () => setEditor(null),
    signIn: () => {
      if (visible) setEditor({ ...visible, signingIn: true });
      onSignIn();
    },
  };
}
