// import React, { useState, useRef } from "react";

// const VoiceRecorder = () => {
//   const [recording, setRecording] = useState(false);
//   const [transcription, setTranscription] = useState("");
//   const [reply, setReply] = useState("");
//   const mediaRecorderRef = useRef(null);
//   const audioChunksRef = useRef([]);
//   const intervalRef = useRef(null);

//   const startRecording = async () => {
//     try {
//       const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
//       // Use audio/webm; some browsers do not support wav recording directly
//       mediaRecorderRef.current = new MediaRecorder(stream, { mimeType: "audio/webm" });
//       audioChunksRef.current = [];

//       mediaRecorderRef.current.ondataavailable = (e) => {
//         if (e.data.size > 0) audioChunksRef.current.push(e.data);
//       };

//       mediaRecorderRef.current.onstop = async () => {
//         if (audioChunksRef.current.length === 0) return;

//         const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
//         const formData = new FormData();
//         formData.append("audio", audioBlob, "speech.webm");
//         formData.append("language", "auto");

//         try {
//           const res = await fetch("http://localhost:4000/transcribe", { method: "POST", body: formData });
//           const data = await res.json();

//           // Append new transcription as a live-typing effect
//           setTranscription((prev) => prev + " " + (data.transcription || ""));
//           setReply(data.processed?.reply || "");
//         } catch (err) {
//           console.error("Error sending audio:", err);
//         } finally {
//           audioChunksRef.current = [];
//         }
//       };

//       mediaRecorderRef.current.start();

//       // Send chunks every 2 seconds for “live” effect
//       intervalRef.current = setInterval(() => {
//         if (mediaRecorderRef.current.state === "recording") {
//           mediaRecorderRef.current.requestData();
//         }
//       }, 2000);

//       setRecording(true);
//     } catch (err) {
//       console.error("Microphone error:", err);
//       alert("Microphone access denied or not supported");
//     }
//   };

//   const stopRecording = () => {
//     if (mediaRecorderRef.current) {
//       mediaRecorderRef.current.stop();
//       mediaRecorderRef.current.stream.getTracks().forEach((track) => track.stop());
//     }
//     if (intervalRef.current) clearInterval(intervalRef.current);
//     setRecording(false);
//   };

//   return (
//     <div style={{ maxWidth: 500, margin: "50px auto", fontFamily: "sans-serif" }}>
//       <h1>Live Voice-to-Text</h1>

//       <button
//         onClick={recording ? stopRecording : startRecording}
//         style={{
//           padding: "10px 20px",
//           background: recording ? "red" : "green",
//           color: "white",
//           border: "none",
//           borderRadius: "5px",
//           cursor: "pointer",
//           marginBottom: "20px",
//         }}
//       >
//         {recording ? "Stop Recording" : "Start Recording"}
//       </button>

//       <div style={{ marginTop: "20px" }}>
//         <h3>Transcription (live):</h3>
//         <p
//           style={{
//             background: "#f1f1f1",
//             padding: "10px",
//             borderRadius: "5px",
//             minHeight: 50,
//             whiteSpace: "pre-wrap",
//           }}
//         >
//           {transcription || "..."}
//         </p>

//         <h3>Reply:</h3>
//         <p
//           style={{
//             background: "#f9f9f9",
//             padding: "10px",
//             borderRadius: "5px",
//             minHeight: 50,
//             whiteSpace: "pre-wrap",
//           }}
//         >
//           {reply || "..."}
//         </p>
//       </div>
//     </div>
//   );
// };

// export default VoiceRecorder;



import React, { useState, useRef } from "react";

const VoiceRecorder = () => {
  const [recording, setRecording] = useState(false);
  const [transcription, setTranscription] = useState("");
  const [reply, setReply] = useState("");
  const [error, setError] = useState(null); // To display errors in the UI
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  const startRecording = async () => {
    // Reset state for a new recording
    setTranscription("");
    setReply("");
    setError(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorderRef.current = new MediaRecorder(stream, { mimeType: "audio/webm" });
      audioChunksRef.current = []; // Clear previous chunks

      // This event fires when the recorder has data available
      mediaRecorderRef.current.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      // This event fires when recording is stopped
      mediaRecorderRef.current.onstop = async () => {
        console.log("Recording stopped. Chunks collected:", audioChunksRef.current.length);

        if (audioChunksRef.current.length === 0) {
          console.warn("No audio chunks were recorded.");
          setError("No audio was recorded. Please try again.");
          return;
        }

        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        const formData = new FormData();
        formData.append("audio", audioBlob, "speech.webm"); // The backend expects the field name "audio"

        try {
          console.log("Sending audio blob to backend. Size:", audioBlob.size);
          const res = await fetch("http://localhost:4000/transcribe", {
            method: "POST",
            body: formData,
          });

          if (!res.ok) {
            // Handle HTTP errors like 500 Internal Server Error
            const errorText = await res.text();
            throw new Error(`Server responded with ${res.status}: ${errorText}`);
          }
          
          const data = await res.json();
          console.log("Received response from backend:", data);

          // CHANGED: State update to replace, not append.
          // This is cleaner since we get the full transcription at once.
          setTranscription(data.transcription || "No transcription available.");
          setReply(data.processed?.reply || "No reply generated.");

        } catch (err) {
          console.error("Error sending audio:", err);
          setError(`Error: ${err.message}`);
        } finally {
          // Clean up the stream tracks
          stream.getTracks().forEach((track) => track.stop());
        }
      };

      // Start recording. The browser will handle collecting data internally.
      mediaRecorderRef.current.start();
      setRecording(true);

    } catch (err) {
      console.error("Microphone error:", err);
      setError("Microphone access denied or not supported by your browser.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
  };

  return (
    <div style={{ maxWidth: 500, margin: "50px auto", fontFamily: "sans-serif", color: '#333' }}>
      <h1>Voice-to-Text</h1>
      <p>Click "Start Recording" and speak. Click "Stop Recording" to transcribe.</p>

      <button
        onClick={recording ? stopRecording : startRecording}
        style={{
          padding: "10px 20px",
          fontSize: '16px',
          background: recording ? "#d9534f" : "#5cb85c",
          color: "white",
          border: "none",
          borderRadius: "5px",
          cursor: "pointer",
          marginBottom: "20px",
        }}
      >
        {recording ? "Stop Recording" : "Start Recording"}
      </button>

      {/* Display Errors */}
      {error && (
        <div style={{ color: 'red', background: '#fdd', padding: 10, borderRadius: 5, marginBottom: 20 }}>
          {error}
        </div>
      )}

      <div style={{ marginTop: "20px" }}>
        <h3>You Said:</h3>
        <p
          style={{
            background: "#f1f1f1",
            padding: "15px",
            borderRadius: "5px",
            minHeight: 50,
            whiteSpace: "pre-wrap",
            lineHeight: 1.5
          }}
        >
          {transcription || "..."}
        </p>

        <h3>Reply from Server:</h3>
        <p
          style={{
            background: "#e9f7ef",
            padding: "15px",
            borderRadius: "5px",
            minHeight: 50,
            whiteSpace: "pre-wrap",
            lineHeight: 1.5
          }}
        >
          {reply || "..."}
        </p>
      </div>
    </div>
  );
};

export default VoiceRecorder;