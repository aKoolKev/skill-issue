// Speech to text with the browser's own recognizer (Web Speech API): Chrome, Edge and Safari,
// on phones and computers. Firefox has none, so callers hide the mic when `speechSupported()`
// is false. The audio goes to the browser maker's service (Google, Apple), not to our server.

// Not in TypeScript's DOM types, so just the parts used here
interface Recognition {
	lang: string;
	interimResults: boolean;
	continuous: boolean;
	onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
	onerror: ((event: { error: string }) => void) | null;
	onend: (() => void) | null;
	start(): void;
	stop(): void;
}
type RecognitionClass = new () => Recognition;

function recognitionClass(): RecognitionClass | undefined {
	if (typeof window === 'undefined') return undefined;
	const w = window as unknown as {
		SpeechRecognition?: RecognitionClass;
		webkitSpeechRecognition?: RecognitionClass;
	};
	return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

export const speechSupported = () => !!recognitionClass();

/** Why listening stopped early, in words for the person, or null when it simply ended */
export function speechErrorText(code: string): string | null {
	if (code === 'not-allowed' || code === 'service-not-allowed')
		return "Microphone blocked. Allow it in your browser's settings for this site.";
	if (code === 'no-speech') return "Didn't catch that. Tap the mic and try again.";
	if (code === 'audio-capture') return 'No microphone found.';
	if (code === 'network') return 'Speech needs a connection. Try again when online.';
	return null; // 'aborted': we stopped it
}

/**
 * Listens for one phrase. `onText` gets the words so far as they're heard, then the final text.
 * Returns a stop function.
 */
export function listen(handlers: {
	onText: (text: string) => void;
	onError: (code: string) => void;
	onEnd: () => void;
}): () => void {
	const Rec = recognitionClass();
	if (!Rec) {
		handlers.onError('not-supported');
		handlers.onEnd();
		return () => {};
	}
	const rec = new Rec();
	rec.lang = navigator.language || 'en-US';
	rec.interimResults = true;
	rec.continuous = false;
	rec.onresult = (event) => {
		const text = Array.from(event.results, (r) => r[0].transcript).join('');
		handlers.onText(text.trim());
	};
	rec.onerror = (event) => handlers.onError(event.error);
	rec.onend = handlers.onEnd;
	rec.start();
	return () => rec.stop();
}
