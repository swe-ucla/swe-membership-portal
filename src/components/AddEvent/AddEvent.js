import React, { useEffect, useState, useCallback } from "react";
import { auth, db } from "../firebase";
import { doc, getDoc, setDoc, updateDoc, deleteField } from "firebase/firestore";
import { useNavigate, useLocation } from "react-router-dom";
import { Timestamp } from "firebase/firestore";
import Popup from "../Popup/Popup";
import {
  EVENT_TYPES,
  COMMITTEES,
  getEventType,
  getCommittee,
} from "../../constants/eventTypes";
import "./AddEvent.css";
import { buildRsvpUrl } from "../../utils/rsvpLink";

// Add Cloudinary constants
const CLOUDINARY_URL = "https://api.cloudinary.com/v1_1/dgtsekxga/image/upload";
const CLOUDINARY_UPLOAD_PRESET = "SWE Membership Portal";
// testing calendar 
const CLUB_CALENDAR_ID = "m980q306mg3rfvuh7jhm43fr5s@group.calendar.google.com";

const buildClubCalendarUrl = (event) => {
  const baseDate = event.date?.toDate ? event.date.toDate() : new Date(event.date);
  const pad = (n) => String(n).padStart(2, "0");

  const toGCalDate = (date, timeStr) => {
    const d = new Date(date);
    if (timeStr) {
      const [h, m] = timeStr.split(":");
      d.setHours(Number(h), Number(m), 0, 0);
    }
    return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
  };

   const start = toGCalDate(baseDate, event.startTime);
  const end = toGCalDate(baseDate, event.endTime || event.startTime);

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.name || "",
    dates: `${start}/${end}`,
    details: event.description || "",
    location: event.location || "",
    src: CLUB_CALENDAR_ID,
  });

  return `https://calendar.google.com/calendar/render?${params}`;

};

const emptyQuestionDraft = {
  text: "",
  required: true,
  type: "shortAnswer",
  options: [""],
};

function QuestionEditor({ title, hint, questions, onChange, onError }) {
  const [draft, setDraft] = useState(emptyQuestionDraft);

  const updateOption = (index, value) => {
    const updatedOptions = [...draft.options];
    updatedOptions[index] = value;
    setDraft((prev) => ({ ...prev, options: updatedOptions }));
  };

  const addQuestion = () => {
    if (!draft.text.trim()) return;

    const needsOptions = ["multipleChoice", "checkboxes", "dropdown"].includes(draft.type);
    if (needsOptions && draft.options.every((opt) => opt.trim() === "")) {
      onError("Please fill in at least one option.");
      return;
    }

    onChange([...questions, { ...draft }]);
    setDraft(emptyQuestionDraft);
  };

  return (
    <div className="questions-section">
      <h3 className="questions-title">{title}</h3>
      {hint && <p className="questions-hint">{hint}</p>}
      {questions.map((question, index) => (
        <div key={index} className="question-item">
          <div className="question-header">
            <p className="question-title">
              <strong>Question {index + 1}:</strong> {question.text}{" "}
            </p>
            <div className="question-actions">
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => onChange(questions.filter((_, i) => i !== index))}
              >
                Remove
              </button>
            </div>
          </div>
          <div className="form-check">
            <input
              type="checkbox"
              className="form-check-input"
              checked={question.required}
              onChange={() =>
                onChange(
                  questions.map((q, i) =>
                    i === index ? { ...q, required: !q.required } : q
                  )
                )
              }
            />
            <label className="form-check-label">Required</label>
          </div>
          {question.options && question.type !== "shortAnswer" && (
            <ul className="mb-0 ps-4 text-start">
              {question.options
                .filter((opt) => opt.trim() !== "")
                .map((opt, i) => (
                  <li key={i}>{opt}</li>
                ))}
            </ul>
          )}
        </div>
      ))}

      <div className="add-question-form">
        <input
          type="text"
          className="add-event-input"
          placeholder="Enter new question"
          value={draft.text}
          onChange={(e) => setDraft((prev) => ({ ...prev, text: e.target.value }))}
        />
        <div className="event-form-group">
          <label>Question Type:</label>
          <select
            className="add-event-select"
            style={{ width: "100%", minWidth: "0", maxWidth: "none" }}
            value={draft.type}
            onChange={(e) =>
              setDraft((prev) => ({
                ...prev,
                type: e.target.value,
                options: [""],
              }))
            }
          >
            <option value="shortAnswer">Short Answer</option>
            <option value="multipleChoice">Multiple Choice</option>
            <option value="checkboxes">Checkboxes</option>
            <option value="trueFalse">True/False</option>
            <option value="dropdown">Dropdown</option>
          </select>
        </div>
        {["multipleChoice", "checkboxes", "dropdown"].includes(draft.type) && (
          <div className="event-form-group">
            <label>Options:</label>
            {draft.options.map((option, index) => (
              <div key={index} className="d-flex align-items-center mb-1">
                <input
                  type="text"
                  className="add-event-input me-2"
                  placeholder={`Option ${index + 1}`}
                  value={option}
                  onChange={(e) => updateOption(index, e.target.value)}
                />
                {draft.options.length > 1 && (
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-danger"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        options: prev.options.filter((_, i) => i !== index),
                      }))
                    }
                  >
                    ✕
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              className="btn btn-sm btn-outline-primary"
              onClick={() =>
                setDraft((prev) => ({ ...prev, options: [...prev.options, ""] }))
              }
              style={{ marginTop: "0.5rem" }}
            >
              Add Option
            </button>
          </div>
        )}
        <div className="form-check" style={{ marginBottom: "0.5rem" }}>
          <input
            type="checkbox"
            className="form-check-input"
            checked={draft.required}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, required: e.target.checked }))
            }
          />
          <label className="form-check-label">Required</label>
        </div>
        <button type="button" className="btn btn-secondary" onClick={addQuestion}>
          Add Question
        </button>
      </div>
    </div>
  );
}

function toDateTimeLocalValue(value) {
  if (!value) return "";
  let date;
  if (value.toDate) date = value.toDate();
  else if (value.seconds != null) date = new Date(value.seconds * 1000);
  else if (value._seconds != null) date = new Date(value._seconds * 1000);
  else date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function AddEvent() {
  const [, setUserDetails] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [eventId, setEventId] = useState("");
  const [shareEventId, setShareEventId] = useState("");
  const [popup, setPopup] = useState({
    isOpen: false,
    message: "",
    toast: false,
    confirm: false,
    onConfirm: null,
  });

  const handlePopupClose = useCallback(() => {
    setPopup({
      isOpen: false,
      message: "",
      toast: false,
      confirm: false,
      onConfirm: null,
    });
  }, []);

  const pad = (n) => n.toString().padStart(2, "0");
  const now = new Date(Date.now());
  const todayDate = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(
    now.getDate()
  )}`;

  const [eventData, setEventData] = useState({
    name: "",
    date: "", // This will be just the date (YYYY-MM-DD)
    startTime: "",
    endTime: "",
    location: "",
    eventType: "",
    committee: "",
    description: "",
    attendanceCode: "",
    points: 1,
    questions: [],
    rsvpQuestions: [],
    signInOpensHoursBefore: 1, // default 1 hour before
    rsvpClosesAt: "",
    photo: null,
  });
  const [useCustomCode, setUseCustomCode] = useState(false);
  const [newQuestion, setNewQuestion] = useState({
    text: "",
    required: true,
    type: "shortAnswer",
    options: [""],
  });
  const [loading, setLoading] = useState(true);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [errors, setErrors] = useState({});

  const navigate = useNavigate();
  const location = useLocation();

  const fetchEventData = useCallback(async (id) => {
    try {
      const eventRef = doc(db, "events", id);
      const eventSnap = await getDoc(eventRef);

      if (eventSnap.exists()) {
        const data = eventSnap.data();

        // Format date and time separately
        let formattedDate = "";
        let extractedStartTime = "";
        let extractedEndTime = "";

        if (data.date) {
          const date = data.date.toDate();
          // Extract just the date part
          const year = date.getFullYear();
          const month = String(date.getMonth() + 1).padStart(2, "0");
          const day = String(date.getDate()).padStart(2, "0");
          formattedDate = `${year}-${month}-${day}`;

          // Extract time from the stored date if startTime isn't separate
          if (!data.startTime) {
            const hours = String(date.getHours()).padStart(2, "0");
            const minutes = String(date.getMinutes()).padStart(2, "0");
            extractedStartTime = `${hours}:${minutes}`;
          }
        }

        setEventData({
          name: data.name || "",
          date: formattedDate,
          startTime: data.startTime || extractedStartTime,
          endTime: data.endTime || extractedEndTime,
          location: data.location || "",
          eventType: getEventType(data),
          committee: getCommittee(data),
          author: data.createdByUser || "",
          description: data.description || "",
          attendanceCode: data.attendanceCode || "",
          points: data.points || 1,
          questions: data.questions || [],
          rsvpQuestions: data.rsvpQuestions || [],
          signInOpensHoursBefore: data.signInOpensHoursBefore || 1,
          rsvpClosesAt: toDateTimeLocalValue(data.rsvpClosesAt),
          photo: data.photo || null,
        });

        // Show preview if photo is a URL
        if (data.photo && typeof data.photo === "string") {
          setPhotoPreview(data.photo);
        } else {
          setPhotoPreview(null);
        }

        setUseCustomCode(!!data.attendanceCode);
        setShareEventId(id);
      } else {
        setPopup({ isOpen: true, message: "Event not found!", toast: true });
        setTimeout(() => navigate("/manageevents"), 3000);
      }
    } catch (error) {
      console.error("Error fetching event data:", error);
      setPopup({
        isOpen: true,
        message: "Failed to load event data.",
        toast: true,
      });
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  const fetchUserData = useCallback(async () => {
    setLoading(true);
    auth.onAuthStateChanged(async (user) => {
      if (user && user.uid) {
        const docRef = doc(db, "Users", user.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setUserDetails(docSnap.data());
          const userData = docSnap.data();
          setIsAdmin(userData.isAdmin || false);
        }
      } else {
        navigate("/login");
        setUserDetails(null);
      }
      setLoading(false);
    });
  }, [navigate]);

  useEffect(() => {
    // Check if we're in edit mode by looking at the URL query params
    const params = new URLSearchParams(location.search);
    const editId = params.get("edit");

    if (editId) {
      setIsEditMode(true);
      setEventId(editId);
      setShareEventId(editId);

      // Try to get event data from localStorage first (it was set in ManageEvents.js)
      const storedEventData = localStorage.getItem("editEventData");
      if (storedEventData) {
        const parsedData = JSON.parse(storedEventData);

        // Initialize form with the event data
        setEventData({
          name: parsedData.name || "",
          date: parsedData.date || "",
          startTime: parsedData.startTime || "",
          endTime: parsedData.endTime || "",
          location: parsedData.location || "",
          eventType: getEventType(parsedData),
          committee: getCommittee(parsedData),
          author: parsedData.createdByUser || "",
          description: parsedData.description || "",
          attendanceCode: parsedData.attendanceCode || "",
          points: parsedData.points || 1,
          questions: parsedData.questions || [],
          rsvpQuestions: parsedData.rsvpQuestions || [],
          rsvpClosesAt: toDateTimeLocalValue(parsedData.rsvpClosesAt),
          photo: parsedData.photo || null,
        });

        // Show preview if photo is a URL
        if (parsedData.photo && typeof parsedData.photo === "string") {
          setPhotoPreview(parsedData.photo);
        } else {
          setPhotoPreview(null);
        }

        // Set custom code checkbox
        setUseCustomCode(!!parsedData.attendanceCode);

        // Clear localStorage after using it
        localStorage.removeItem("editEventData");
      } else {
        // If not in localStorage, fetch from Firestore
        fetchEventData(editId);
      }
    }

    fetchUserData();
    document.body.classList.add("add-event-page");
    return () => {
      document.body.classList.remove("add-event-page");
    };
  }, [fetchEventData, fetchUserData, location.search]);

  useEffect(() => {
    // Check if we're in edit mode by looking at the URL query params
    const params = new URLSearchParams(location.search);
    const editId = params.get("edit");

    if (editId) {
      setIsEditMode(true);
      setEventId(editId);
      setShareEventId(editId);

      // Try to get event data from localStorage first (it was set in ManageEvents.js)
      const storedData = localStorage.getItem("editEventData");
      if (storedData) {
        const parsedData = JSON.parse(storedData);
        setEventData(parsedData);
        setPhotoPreview(parsedData.photo || null);
        // Show preview if photo is a URL
        if (parsedData.photo && typeof parsedData.photo === "string") {
          setPhotoPreview(parsedData.photo);
        } else {
          setPhotoPreview(null);
        }

        // Set custom code checkbox
        setUseCustomCode(!!parsedData.attendanceCode);

        // Clear localStorage after using it
        localStorage.removeItem("editEventData");
      } else {
        // If not in localStorage, fetch from Firestore
        fetchEventData(editId);
      }
    }

    fetchUserData();
    document.body.classList.add("add-event-page");
    return () => {
      document.body.classList.remove("add-event-page");
    };
  }, [fetchEventData, fetchUserData, location.search]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;

    // Clear error when user starts typing
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }

    // Set word limit on event description to 180
    if (name === "description") {
      const wordCount = value.trim().split(/\s+/).filter(Boolean).length;
      if (wordCount > 180) {
        setPopup({
          isOpen: true,
          message: "Description cannot exceed 180 words.",
          toast: true,
        });
        return;
      }
    }

    setEventData((prevData) => ({
      ...prevData,
      [name]: value,
    }));
  };

  const generateAttendanceCode = () => {
    const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    let code = "";
    for (let i = 0; i < 6; i++) {
      code += letters.charAt(Math.floor(Math.random() * letters.length));
    }
    return code;
  };

  const handleCodeChange = (e) => {
    let value = e.target.value.toUpperCase();
    value = value.replace(/[^A-Z]/g, "");
    if (value.length <= 6) {
      setEventData((prev) => ({
        ...prev,
        attendanceCode: value,
      }));
    }
  };

  const handleAddQuestion = () => {
    if (!newQuestion.text.trim()) return;

    const { type, options } = newQuestion;

    // Check that at least one option is filled if it's multiple choice or checkboxes
    if (
      (type === "multipleChoice" ||
        type === "checkboxes" ||
        type === "dropdown") &&
      options.every((opt) => opt.trim() === "")
    ) {
      setPopup({
        isOpen: true,
        message: "Please fill in at least one option.",
        toast: true,
      });
      return;
    }

    setEventData((prev) => ({
      ...prev,
      questions: [...prev.questions, { ...newQuestion }],
    }));

    setNewQuestion({
      text: "",
      required: true,
      type: "shortAnswer",
      options: [""],
    });
  };

  const handleRemoveQuestion = (indexToRemove) => {
    setEventData((prev) => ({
      ...prev,
      questions: prev.questions.filter((_, index) => index !== indexToRemove),
    }));
  };

  const handleQuestionRequiredChange = (index) => {
    setEventData((prev) => ({
      ...prev,
      questions: prev.questions.map((q, i) =>
        i === index ? { ...q, required: !q.required } : q
      ),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const newErrors = {};
    if (!eventData.name.trim()) newErrors.name = "This field is required";
    if (!eventData.date) newErrors.date = "This field is required";
    if (!eventData.startTime) newErrors.startTime = "This field is required";
    if (!eventData.endTime) newErrors.endTime = "This field is required";
    if (!eventData.location.trim())
      newErrors.location = "This field is required";
    if (!eventData.eventType) newErrors.eventType = "This field is required";
    if (!eventData.committee) newErrors.committee = "This field is required";
    if (!eventData.description.trim())
      newErrors.description = "This field is required";
    if (!eventData.points || eventData.points < 1)
      newErrors.points = "This field is required";
    if (
      !eventData.signInOpensHoursBefore ||
      eventData.signInOpensHoursBefore < 1
    )
      newErrors.signInOpensHoursBefore = "This field is required";

    if (useCustomCode && eventData.attendanceCode.length !== 6) {
      newErrors.attendanceCode = "Attendance code must be exactly 6 letters";
    }

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      return;
    }

    try {
      // Combine date and startTime for event timestamp
      const [year, month, day] = eventData.date.split("-");
      const [startHours = 0, startMinutes = 0] = eventData.startTime.split(":");
      const eventStartDate = new Date(
        year,
        month - 1,
        day,
        startHours,
        startMinutes,
        0,
        0
      );
      const timestamp = Timestamp.fromDate(eventStartDate);

      let attendanceCode = useCustomCode
        ? eventData.attendanceCode
        : (isEditMode && eventData.attendanceCode) || generateAttendanceCode();

      if (useCustomCode && attendanceCode.length !== 6) {
        setPopup({
          isOpen: true,
          message: "Custom attendance code must be exactly 6 letters.",
          toast: true,
        });
        return;
      }

      // --- Cloudinary upload logic ---
      let photoURL = eventData.photo;
      if (eventData.photo && eventData.photo instanceof File) {
        const formData = new FormData();
        formData.append("file", eventData.photo);
        formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
        const response = await fetch(CLOUDINARY_URL, {
          method: "POST",
          body: formData,
        });
        if (!response.ok) {
          setPopup({
            isOpen: true,
            message: "Failed to upload event photo.",
            toast: true,
          });
          return;
        }
        const data = await response.json();
        photoURL = data.secure_url;
      }
      // --- End Cloudinary upload logic ---

      if (isEditMode) {
        // Update existing event
        const eventRef = doc(db, "events", eventId);

        await updateDoc(eventRef, {
          name: eventData.name,
          date: timestamp,
          startTime: eventData.startTime,
          endTime: eventData.endTime,
          location: eventData.location,
          eventType: eventData.eventType,
          createdBy: eventData.committee,
          createdByUser: auth.currentUser.uid,
          description: eventData.description,
          attendanceCode: attendanceCode,
          points: Number(eventData.points),
          signInOpensHoursBefore: eventData.signInOpensHoursBefore,
          questions: eventData.questions,
          rsvpQuestions: eventData.rsvpQuestions || [],
          rsvpClosesAt: eventData.rsvpClosesAt
            ? Timestamp.fromDate(new Date(eventData.rsvpClosesAt))
            : deleteField(),
          photo: photoURL,
          lastUpdated: new Date().toISOString(),
        });

        setPopup({
          isOpen: true,
          message: "Event updated successfully!",
          toast: true,
        });
        setTimeout(() => {
          navigate("/manageevents");
        }, 3000);
      } else {
        // Create new event
        const newEventId = `${Date.now()}`;
        const eventRef = doc(db, "events", newEventId);

        await setDoc(eventRef, {
          name: eventData.name,
          date: timestamp,
          startTime: eventData.startTime,
          endTime: eventData.endTime,
          location: eventData.location,
          eventType: eventData.eventType,
          createdBy: eventData.committee,
          createdByUser: auth.currentUser.uid,
          description: eventData.description,
          createdAt: new Date().toISOString(),
          attendanceCode: attendanceCode,
          points: Number(eventData.points),
          signInOpensHoursBefore: eventData.signInOpensHoursBefore,
          questions: eventData.questions,
          rsvpQuestions: eventData.rsvpQuestions || [],
          ...(eventData.rsvpClosesAt
            ? { rsvpClosesAt: Timestamp.fromDate(new Date(eventData.rsvpClosesAt)) }
            : {}),
          photo: photoURL,
        });
        setShareEventId(newEventId);

        setPopup({
          isOpen: true,
          message: "Event created!",
          toast: true,
        });

        setTimeout(() => {
          window.open(buildClubCalendarUrl(eventData), "_blank");
        }, 2000);

        setTimeout(() => {
          navigate("/manageevents");
        }, 5000);
      }

      // Reset form
      setEventData({
        name: "",
        date: "",
        startTime: "",
        endTime: "",
        location: "",
        eventType: "",
        committee: "",
        description: "",
        attendanceCode: "",
        points: 1,
        questions: [],
        rsvpQuestions: [],
        signInOpensHoursBefore: 1,
        rsvpClosesAt: "",
        photo: null,
        author: "",
      });
      setPhotoPreview(null);
      setUseCustomCode(false);
    } catch (error) {
      console.error(
        `Error ${isEditMode ? "updating" : "creating"} event:`,
        error
      );
      setPopup({
        isOpen: true,
        message: `Failed to ${
          isEditMode ? "update" : "create"
        } the event. Try again later.`,
        toast: true,
      });
    }
  };

  const updateNewQuestionOption = (index, value) => {
    const updatedOptions = [...newQuestion.options];
    updatedOptions[index] = value;
    setNewQuestion((prev) => ({ ...prev, options: updatedOptions }));
  };

  const addNewOptionField = () => {
    setNewQuestion((prev) => ({ ...prev, options: [...prev.options, ""] }));
  };

  const handleDeleteOption = (indexToRemove) => {
    setNewQuestion((prev) => ({
      ...prev,
      options: prev.options.filter((_, i) => i !== indexToRemove),
    }));
  };

  const copyRsvpLink = async () => {
    if (!shareEventId) return;
    try {
      await navigator.clipboard.writeText(buildRsvpUrl(shareEventId));
      setPopup({
        isOpen: true,
        message: "RSVP link copied.",
        toast: true,
      });
    } catch (error) {
      console.error("Error copying RSVP link:", error);
      setPopup({
        isOpen: true,
        message: "Couldn't copy the RSVP link.",
        toast: true,
      });
    }
  };

  const handlePhotoChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setEventData((prev) => ({ ...prev, photo: file }));
      setPhotoPreview(URL.createObjectURL(file));
    } else {
      setEventData((prev) => ({ ...prev, photo: null }));
      setPhotoPreview(null);
    }
  };

  if (loading) {
    return (
      <div className="add-event-container">
        <div className="loading-spinner"></div>
        <p>Loading...</p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="unauthorized-message">
        <p>You do not have permission to view this page.</p>
      </div>
    );
  }

  return (
    <div className="add-event-container">
      <Popup
        isOpen={popup.isOpen}
        onClose={handlePopupClose}
        message={popup.message}
        toast={popup.toast}
        confirm={popup.confirm}
        onConfirm={popup.onConfirm}
      />
      <h2 className="add-event-title">
        {isEditMode ? "Edit Event" : "Add Event"}
      </h2>
      <form className="add-event-form" onSubmit={handleSubmit}>
        <div className="form-layout">
          <div className="photo-section">
            <div className="photo-upload-container">
              {photoPreview ? (
                <div className="photo-preview">
                  <img src={photoPreview} alt="Event Preview" />
                  <button
                    type="button"
                    className="edit-photo-btn"
                    onClick={() =>
                      document.getElementById("event-photo-input").click()
                    }
                  >
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                      <path
                        d="M8.5 2.5H3.5C3.22386 2.5 3 2.72386 3 3V13C3 13.2761 3.22386 13.5 3.5 13.5H12.5C12.7761 13.5 13 13.2761 13 13V8M8.5 2.5L13 7M8.5 2.5V6.5C8.5 6.77614 8.72386 7 9 7H13"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                </div>
              ) : (
                <div className="photo-placeholder">
                  <span>Upload a photo</span>
                  <button
                    type="button"
                    className="edit-photo-btn"
                    onClick={() =>
                      document.getElementById("event-photo-input").click()
                    }
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="24"
                      height="24"
                      viewBox="0 0 24 24"
                      fill="none"
                    >
                      <path
                        d="M5 19H6.425L16.2 9.225L14.775 7.8L5 17.575V19ZM3 21V16.75L16.2 3.575C16.4 3.39167 16.6208 3.25 16.8625 3.15C17.1042 3.05 17.3583 3 17.625 3C17.8917 3 18.15 3.05 18.4 3.15C18.65 3.25 18.8667 3.4 19.05 3.6L20.425 5C20.625 5.18333 20.7708 5.4 20.8625 5.65C20.9542 5.9 21 6.15 21 6.4C21 6.66667 20.9542 6.92083 20.8625 7.1625C20.7708 7.40417 20.625 7.625 20.425 7.825L7.25 21H3ZM15.475 8.525L14.775 7.8L16.2 9.225L15.475 8.525Z"
                        fill="white"
                      />
                    </svg>
                  </button>
                </div>
              )}
              <input
                id="event-photo-input"
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                style={{ display: "none" }}
              />
            </div>
          </div>

          <div className="event-name-section">
            <div className="event-form-group">
              <label className="form-label">Event Name:</label>
              <input
                type="text"
                name="name"
                className="add-event-input"
                value={eventData.name}
                onChange={handleInputChange}
                placeholder=""
              />
              {errors.name && <p className="error-text">{errors.name}</p>}
            </div>
          </div>
        </div>

        <div className="time-fields">
          <div className="event-form-group">
            <label className="form-label">Date:</label>
            <input
              type="date"
              name="date"
              className="add-event-input"
              value={eventData.date}
              onChange={handleInputChange}
              min={todayDate}
            />
            {errors.date && <p className="error-text">{errors.date}</p>}
          </div>

          <div className="event-form-group">
            <label className="form-label">Start Time:</label>
            <input
              type="time"
              name="startTime"
              className="add-event-input"
              value={eventData.startTime}
              onChange={handleInputChange}
            />
            {errors.startTime && (
              <p className="error-text">{errors.startTime}</p>
            )}
          </div>

          <div className="event-form-group">
            <label className="form-label">End Time:</label>
            <input
              type="time"
              name="endTime"
              className="add-event-input"
              value={eventData.endTime}
              onChange={handleInputChange}
            />
            {errors.endTime && <p className="error-text">{errors.endTime}</p>}
          </div>
        </div>

        <div className="event-form-group">
          <label className="form-label">Location:</label>
          <input
            type="text"
            name="location"
            className="add-event-input"
            value={eventData.location}
            onChange={handleInputChange}
            placeholder=""
          />
          {errors.location && <p className="error-text">{errors.location}</p>}
        </div>

        <div className="event-form-group">
          <label className="form-label">Event type:</label>
          <select
            name="eventType"
            className="add-event-select"
            value={eventData.eventType}
            onChange={handleInputChange}
          >
            <option value="" disabled>
              Select an event type
            </option>
            {EVENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
          {errors.eventType && <p className="error-text">{errors.eventType}</p>}
        </div>

        <div className="event-form-group">
          <label className="form-label">Committee:</label>
          <select
            name="committee"
            className="add-event-select"
            value={eventData.committee}
            onChange={handleInputChange}
          >
            <option value="" disabled>
              Select a committee
            </option>
            {COMMITTEES.map((committee) => (
              <option key={committee} value={committee}>
                {committee}
              </option>
            ))}
          </select>
          {errors.committee && <p className="error-text">{errors.committee}</p>}
        </div>

        <div className="slider-section">
          <div className="slider-group">
            <div className="slider-header">
              {/* <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" fill="currentColor"/>
              </svg> */}
              <span>Points:</span>
            </div>
            <div className="slider-container">
              <input
                type="range"
                name="points"
                min="1"
                max="5"
                value={eventData.points}
                onChange={handleInputChange}
                className="modern-slider"
              />
              <span className="slider-value">{eventData.points} pts</span>
            </div>
            {errors.points && <p className="error-text">{errors.points}</p>}
          </div>

          <div className="slider-group">
            <div className="slider-header">
              {/* <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <path d="M10 8a3 3 0 100-6 3 3 0 000 6zM3.465 14.493a1.23 1.23 0 00.41 1.412A9.957 9.957 0 0010 18c2.31 0 4.438-.784 6.131-2.1.43-.333.604-.903.408-1.41a7.002 7.002 0 00-13.074.003z" fill="currentColor"/>
              </svg> */}
              <span>Sign-in Opens:</span>
            </div>
            <div className="slider-container">
              <input
                type="range"
                name="signInOpensHoursBefore"
                min="1"
                max="24"
                value={eventData.signInOpensHoursBefore}
                onChange={(e) =>
                  setEventData((prev) => ({
                    ...prev,
                    signInOpensHoursBefore: Number(e.target.value),
                  }))
                }
                className="modern-slider sign-in-slider"
              />
              <span className="slider-value">
                {eventData.signInOpensHoursBefore} hour(s) before event
              </span>
            </div>
            {errors.signInOpensHoursBefore && (
              <p className="error-text">{errors.signInOpensHoursBefore}</p>
            )}
          </div>
        </div>

        <div className="event-form-group">
          <label className="form-label">RSVP closes:</label>
          <input
            type="datetime-local"
            name="rsvpClosesAt"
            className="add-event-input"
            value={eventData.rsvpClosesAt || ""}
            onChange={handleInputChange}
          />
          <p className="questions-hint">
            Leave this blank to close RSVP when sign-in opens ({eventData.signInOpensHoursBefore} hour(s) before the event).
          </p>
        </div>

        <div className="event-form-group">
          <label className="form-label">Description:</label>
          <textarea
            name="description"
            className="add-event-textarea"
            value={eventData.description}
            onChange={handleInputChange}
            placeholder="Max 300 Words"
          />
          {errors.description && (
            <p className="error-text">{errors.description}</p>
          )}
        </div>

        <div className="event-form-group">
          <label className="form-label">Attendance Code:</label>
          <div className="d-flex align-items-center mb-2">
            <input
              type="checkbox"
              className="form-check-input me-2"
              id="useCustomCode"
              checked={useCustomCode}
              onChange={(e) => {
                setUseCustomCode(e.target.checked);
                if (!e.target.checked && !isEditMode) {
                  setEventData((prev) => ({ ...prev, attendanceCode: "" }));
                }
              }}
            />
            <label htmlFor="useCustomCode" className="custom-code-text">
              Use custom attendance code (
              {isEditMode
                ? "Existing attendance code will be preserved"
                : "A random 6-letter code will be generated when the event is created"}
              )
            </label>
          </div>

          {useCustomCode ? (
            <>
              <input
                type="text"
                className="add-event-input"
                placeholder="Enter 6-letter code"
                value={eventData.attendanceCode}
                onChange={handleCodeChange}
                maxLength={6}
              />
              {errors.attendanceCode && (
                <p className="error-text">{errors.attendanceCode}</p>
              )}
            </>
          ) : null}
        </div>

        <QuestionEditor
          title="RSVP Questions"
          hint="Asked in the RSVP popup. These are separate from the sign-in questions below."
          questions={eventData.rsvpQuestions || []}
          onChange={(rsvpQuestions) =>
            setEventData((prev) => ({ ...prev, rsvpQuestions }))
          }
          onError={(message) =>
            setPopup({ isOpen: true, message, toast: true })
          }
        />

        <div className="questions-section">
          <h3 className="questions-title">Event Questions</h3>
          {eventData.questions.map((question, index) => (
            <div key={index} className="question-item">
              <div className="question-header">
                <p className="question-title">
                  <strong>Question {index + 1}:</strong> {question.text}{" "}
                  {/* don't need to render question type for now
                  <em className="question-type">
                    {questionTypeMap[question.type] || question.type}
                  </em>
                  */}
                </p>
                <div className="question-actions">
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => handleRemoveQuestion(index)}
                  >
                    Remove
                  </button>
                </div>
              </div>
              <div className="form-check">
                <input
                  type="checkbox"
                  className="form-check-input"
                  checked={question.required}
                  onChange={() => handleQuestionRequiredChange(index)}
                />
                <label className="form-check-label">Required</label>
              </div>
              {question.options && question.type !== "shortAnswer" && (
                <ul className="mb-0 ps-4 text-start">
                  {question.options
                    .filter((opt) => opt.trim() !== "")
                    .map((opt, i) => (
                      <li key={i}>{opt}</li>
                    ))}
                </ul>
              )}
            </div>
          ))}

          <div className="add-question-form">
            <input
              type="text"
              className="add-event-input"
              placeholder="Enter new question"
              value={newQuestion.text}
              onChange={(e) =>
                setNewQuestion((prev) => ({ ...prev, text: e.target.value }))
              }
            />
            <div className="event-form-group">
              <label>Question Type:</label>
              <select
                className="add-event-select"
                type="text"
                style={{ width: "100%", minWidth: "0", maxWidth: "none" }}
                value={newQuestion.type}
                onChange={(e) =>
                  setNewQuestion((prev) => ({
                    ...prev,
                    type: e.target.value,
                    options: [""],
                  }))
                }
              >
                <option value="shortAnswer">Short Answer</option>
                <option value="multipleChoice">Multiple Choice</option>
                <option value="checkboxes">Checkboxes</option>
                <option value="trueFalse">True/False</option>
                <option value="dropdown">Dropdown</option>
              </select>
            </div>
            {["multipleChoice", "checkboxes", "dropdown"].includes(
              newQuestion.type
            ) && (
              <div className="event-form-group">
                <label>Options:</label>
                {newQuestion.options.map((option, index) => (
                  <div key={index} className="d-flex align-items-center mb-1">
                    <input
                      type="text"
                      className="add-event-input me-2"
                      placeholder={`Option ${index + 1}`}
                      value={option}
                      onChange={(e) =>
                        updateNewQuestionOption(index, e.target.value)
                      }
                      disabled={newQuestion.type === "trueFalse"}
                    />
                    {newQuestion.options.length > 1 &&
                      newQuestion.type !== "trueFalse" && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger"
                          onClick={() => handleDeleteOption(index)}
                        >
                          ✕
                        </button>
                      )}
                  </div>
                ))}

                <button
                  type="button"
                  className="btn btn-sm btn-outline-primary"
                  onClick={addNewOptionField}
                  style={{ marginTop: "0.5rem" }}
                >
                  Add Option
                </button>
              </div>
            )}
            <div className="form-check" style={{ marginBottom: "0.5rem" }}>
              <input
                type="checkbox"
                className="form-check-input"
                checked={newQuestion.required}
                onChange={(e) =>
                  setNewQuestion((prev) => ({
                    ...prev,
                    required: e.target.checked,
                  }))
                }
              />
              <label className="form-check-label">Required</label>
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleAddQuestion}
            >
              Add Question
            </button>
          </div>
        </div>

        <div className="event-form-actions">
          <button
            type="button"
            className="btn"
            onClick={() => navigate("/manageevents")}
          >
            Cancel
          </button>
          <button type="submit" className="btn btn-success">
            Save
          </button>
        </div>

        <div className="rsvp-link-section">
          <label className="form-label">RSVP link</label>
          {shareEventId ? (
            <div className="rsvp-link-controls">
              <input
                type="text"
                className="add-event-input rsvp-link-input"
                readOnly
                value={buildRsvpUrl(shareEventId)}
                onFocus={(e) => e.target.select()}
              />
              <button type="button" className="btn btn-secondary" onClick={copyRsvpLink}>
                Copy link
              </button>
            </div>
          ) : (
            <p className="questions-hint">
              Save the event to get a link. It also shows up on Manage Events.
            </p>
          )}
          {/* <p className="questions-hint">
            Opening the link signs the member in if needed, then stays on Upcoming Events and opens this event’s RSVP popup.
          </p> */}
        </div>
      </form>
    </div>
  );
}

export default AddEvent;
