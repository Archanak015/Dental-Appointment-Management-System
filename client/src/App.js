import React, { useState, useMemo, useCallback, useEffect } from 'react';
import axios from 'axios';
import './App.css';

// --- API CONFIGURATION ---
const API_URL = (
  process.env.REACT_APP_API_URL ||
  (process.env.NODE_ENV === 'development' ? 'http://localhost:5000' : '')
).replace(/\/+$/, '');

// --- IMAGE LINKS ---
const IMAGES = {
  landing: 'https://images.unsplash.com/photo-1629909613654-28e377c37b09?auto=format&fit=crop&w=1920&q=80',
  rootCanal: '/rootcanal.jpg',
  whitening: '/whitening.jpg',
  cleaning: '/cleaning.jpg',
  braces: '/braces.jpg',
  general: 'https://images.unsplash.com/photo-1598256989800-fe5f95da9787?auto=format&fit=crop&w=500&q=60',
  implants: 'https://images.unsplash.com/photo-1609840114035-3c981b782dfe?auto=format&fit=crop&w=500&q=60',
};

// --- SERVICES LIST ---
const SERVICES_DATA = [
  { id: 0, title: 'General Checkup', img: IMAGES.general, desc: 'Regular dental checkups.', price: 100, sittings: 1 },
  { id: 1, title: 'Root Canal', img: IMAGES.rootCanal, desc: 'Advanced painless technology.', price: 2000, sittings: 3 },
  { id: 2, title: 'Teeth Whitening', img: IMAGES.whitening, desc: 'Get a sparkling white smile.', price: 2000, sittings: 1 },
  { id: 3, title: 'Dental Cleaning', img: IMAGES.cleaning, desc: 'Complete oral hygiene.', price: 750, sittings: 1 },
  { id: 4, title: 'Braces & Aligners', img: IMAGES.braces, desc: 'Perfect teeth alignment.', price: 30000, sittings: 12 },
  { id: 5, title: 'Invisalign', img: IMAGES.implants, desc: 'Clear aligners.', price: 100000, sittings: 10 },
];

const toLocalISODate = (d = new Date()) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getToday = () => toLocalISODate();

const getMaxDate = () => {
  const d = new Date();
  d.setDate(d.getDate() + 5);
  return toLocalISODate(d);
};

const formatTime = (time24) => {
  if (!time24) return '';
  const [hour, minute] = time24.split(':');
  const h = parseInt(hour, 10);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${minute} ${ampm}`;
};

const getHourFromTimeStr = (timeStr) => {
  if (!timeStr) return -1;
  const [time, modifier] = timeStr.split(' ');
  let [hours] = time.split(':');
  hours = parseInt(hours, 10);
  if (hours === 12 && modifier === 'AM') hours = 0;
  if (hours !== 12 && modifier === 'PM') hours += 12;
  return hours;
};

const sortAppointments = (list, isConfirmed = false) =>
  [...list].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    if (isConfirmed) {
      if (!a.time) return 1;
      if (!b.time) return -1;
      return a.time.localeCompare(b.time);
    }
    return a.id - b.id;
  });

const getApiErrorMessage = (error, fallback) =>
  error?.response?.data?.message || fallback;

function App() {
  const [page, setPage] = useState('landing');
  const [activeTab, setActiveTab] = useState('services');
  const [doctorTab, setDoctorTab] = useState('requests');
  const [user, setUser] = useState(null);
  const [authToken, setAuthToken] = useState('');

  // --- STATES ---
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');
  const [filterTimePeriod, setFilterTimePeriod] = useState('all');

  const [username, setUsername] = useState('');
  const [phone, setPhone] = useState('');
  const [secret, setSecret] = useState('');
  const [showDoctorLogin, setShowDoctorLogin] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [email, setEmail] = useState('');
  const [age, setAge] = useState('');
  const [appointments, setAppointments] = useState([]);
  const [myAppointments, setMyAppointments] = useState([]);
  const [publicReviews, setPublicReviews] = useState([]);

  const [clinicInfo, setClinicInfo] = useState({
    openTime: '10:00 AM',
    closeTime: '08:00 PM',
    days: 'Mon-Sat',
    address: 'Vidyanagara extension, Chitradurga, Karnataka',
    contactPhone: '+91 85537 67320',
    contactEmail: 'contact@amruthadental.com',
  });

  const [date, setDate] = useState('');
  const [service, setService] = useState('General Checkup');
  const [assignTime, setAssignTime] = useState({});
  const [nextSittingDates, setNextSittingDates] = useState({});
  const [nextSittingTimes, setNextSittingTimes] = useState({});
  const [rating, setRating] = useState(0);
  const [review, setReview] = useState('');

  useEffect(() => {
    if (authToken) {
      axios.defaults.headers.common.Authorization = `Bearer ${authToken}`;
    } else {
      delete axios.defaults.headers.common.Authorization;
    }
  }, [authToken]);

  const handleLogout = useCallback(() => {
    localStorage.removeItem('dental_token');
    localStorage.removeItem('dental_user');
    setAuthToken('');
    setUser(null);
    setOtp('');
    setOtpSent(false);
    setSecret('');
    setErrorMsg('');
    setPage('landing');
  }, []);

  useEffect(() => {
    const interceptorId = axios.interceptors.response.use(
      (response) => response,
      (error) => {
        const code = error?.response?.data?.errorCode;
        if (
          error?.response?.status === 401 &&
          (code === 'AUTH_TOKEN_EXPIRED' ||
            code === 'AUTH_TOKEN_INVALID' ||
            code === 'AUTH_TOKEN_MISSING')
        ) {
          handleLogout();
          setErrorMsg('Session expired. Please sign in again.');
        }
        return Promise.reject(error);
      }
    );
    return () => {
      axios.interceptors.response.eject(interceptorId);
    };
  }, [handleLogout]);

  const handleDateChange = (e) => {
    const val = e.target.value;
    if (!val) {
      setDate('');
      return;
    }
    const parts = val.split('-');
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    if (d.getDay() === 0) {
      alert('⚠️ Clinic is closed on Sundays. Please select another date.');
      setDate('');
      return;
    }
    setDate(val);
  };

  // --- MASTER FILTER LOGIC (Name + Date + Time) ---
  const filteredAdminAppts = useMemo(
    () =>
      appointments.filter((appt) => {
        const pName = appt.User ? appt.User.username.toLowerCase() : '';
        const sName = appt.service.toLowerCase();
        const term = searchTerm.toLowerCase();

        const matchesSearch = pName.includes(term) || sName.includes(term);

        const apptDate = appt.date;
        let matchesDate = true;
        if (filterStartDate && filterEndDate) {
          matchesDate = apptDate >= filterStartDate && apptDate <= filterEndDate;
        } else if (filterStartDate) {
          matchesDate = apptDate >= filterStartDate;
        } else if (filterEndDate) {
          matchesDate = apptDate <= filterEndDate;
        }

        let matchesTime = true;
        if (filterTimePeriod !== 'all') {
          if (appt.time) {
            const hour = getHourFromTimeStr(appt.time);
            if (filterTimePeriod === 'morning') matchesTime = hour < 12;
            else if (filterTimePeriod === 'afternoon') matchesTime = hour >= 12 && hour < 16;
            else if (filterTimePeriod === 'evening') matchesTime = hour >= 16;
          } else {
            matchesTime = false;
          }
        }

        return matchesSearch && matchesDate && matchesTime;
      }),
    [appointments, searchTerm, filterStartDate, filterEndDate, filterTimePeriod]
  );

  const pendingAppts = useMemo(
    () => sortAppointments(filteredAdminAppts.filter((a) => a.status === 'pending'), false),
    [filteredAdminAppts]
  );
  const confirmedAppts = useMemo(
    () => sortAppointments(filteredAdminAppts.filter((a) => a.status === 'confirmed'), true),
    [filteredAdminAppts]
  );
  const completedAppts = useMemo(
    () => sortAppointments(filteredAdminAppts.filter((a) => a.status === 'completed'), false),
    [filteredAdminAppts]
  );
  const declinedAppts = useMemo(
    () => sortAppointments(filteredAdminAppts.filter((a) => a.status === 'cancelled'), false),
    [filteredAdminAppts]
  );
  const feedbackAppts = useMemo(
    () => filteredAdminAppts.filter((a) => a.rating > 0),
    [filteredAdminAppts]
  );

  const validateInputs = () => {
    if (!username || !phone) {
      alert('Please fill in both Name and Phone Number.');
      return false;
    }
    if (!/^[A-Za-z\s]+$/.test(username)) {
      alert('⚠️ Name must contain only alphabets.');
      return false;
    }
    if (!/[aeiouAEIOU]/.test(username)) {
      alert('⚠️ Please enter a valid name.');
      return false;
    }
    if (/(.)\1{2,}/.test(username)) {
      alert('⚠️ Invalid Name: Too many repeated characters.');
      return false;
    }
    if (username.trim().length < 3) {
      alert('Name too short.');
      return false;
    }
    if (!/^\d{10}$/.test(phone)) {
      alert('Invalid Phone Number.');
      return false;
    }
    if (/^(\d)\1{9}$/.test(phone)) {
      alert('Invalid Phone Number.');
      return false;
    }
    return true;
  };

  const authHeaders = (tokenOverride) => {
    const token = tokenOverride || authToken;
    return token ? { headers: { Authorization: `Bearer ${token}` } } : undefined;
  };

  const loadClinicInfo = useCallback(async () => {
    try {
      const res = await axios.get(`${API_URL}/info`);
      if (res.data) setClinicInfo(res.data);
    } catch (e) {
      setErrorMsg(getApiErrorMessage(e, 'Unable to load clinic timings.'));
    }
  }, []);

  const loadAdminData = useCallback(
    async (tokenOverride) => {
      setLoading(true);
      setErrorMsg('');
      try {
        const res = await axios.get(`${API_URL}/appointments`, authHeaders(tokenOverride));
        setAppointments(res.data);
        await loadClinicInfo();
      } catch (e) {
        setErrorMsg(getApiErrorMessage(e, 'Failed to load appointments.'));
      } finally {
        setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [authToken, loadClinicInfo]
  );

  const loadMyAppointments = useCallback(
    async (userIdOverride, tokenOverride) => {
      const targetId = userIdOverride || user?.id;
      if (!targetId) return;
      const res = await axios.get(
        `${API_URL}/my-appointments/${targetId}`,
        authHeaders(tokenOverride)
      );
      setMyAppointments(res.data);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user, authToken]
  );

  const loadPublicReviews = useCallback(async () => {
    try {
      const res = await axios.get(`${API_URL}/reviews`);
      setPublicReviews(res.data);
    } catch (e) {
      setErrorMsg(getApiErrorMessage(e, 'Unable to load public reviews.'));
    }
  }, []);

  const refreshPatientData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setErrorMsg('');
    try {
      await Promise.all([loadMyAppointments(), loadClinicInfo(), loadPublicReviews()]);
    } catch (e) {
      setErrorMsg(getApiErrorMessage(e, 'Failed to refresh data.'));
    } finally {
      setLoading(false);
    }
  }, [user, loadMyAppointments, loadClinicInfo, loadPublicReviews]);

  const loginUser = (userData) => {
    const token = userData.token || '';
    if (token) {
      axios.defaults.headers.common.Authorization = `Bearer ${token}`;
      setAuthToken(token);
      localStorage.setItem('dental_token', token);
    }
    localStorage.setItem('dental_user', JSON.stringify(userData));
    setUser(userData);
    setUsername(userData.username);
    setEmail(userData.email || '');
    setAge(userData.age || '');
    setErrorMsg('');

    if (userData.role === 'admin') {
      setPage('admin-home');
      loadAdminData(token);
    } else {
      setPage('patient-home');
      loadClinicInfo();
      loadPublicReviews();
      loadMyAppointments(userData.id, token).catch((e) =>
        setErrorMsg(getApiErrorMessage(e, 'Failed to load appointment history.'))
      );
    }
  };

  useEffect(() => {
    try {
      const savedToken = localStorage.getItem('dental_token');
      const savedUserRaw = localStorage.getItem('dental_user');
      if (savedToken && savedUserRaw) {
        const parsedUser = JSON.parse(savedUserRaw);
        loginUser({ ...parsedUser, token: savedToken });
      }
    } catch (e) {
      localStorage.removeItem('dental_token');
      localStorage.removeItem('dental_user');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSendOtp = async () => {
    if (!validateInputs()) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await axios.post(`${API_URL}/send-otp`, { phone, name: username });
      setOtpSent(true);
      alert(res.data?.demoMode ? res.data.message : `OTP sent to ${phone}`);
    } catch (error) {
      const msg = getApiErrorMessage(error, 'Failed to send SMS.');
      setErrorMsg(msg);
      alert(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyAndRegister = async () => {
    if (otp.length !== 6) {
      alert('Enter valid 6-digit OTP');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    try {
      const verifyRes = await axios.post(`${API_URL}/verify-otp`, { phone, otp });
      const verificationToken = verifyRes.data?.verificationToken;
      setTimeout(async () => {
        try {
          const res = await axios.post(`${API_URL}/register`, {
            username,
            phone,
            secret: '',
            verificationToken,
          });
          loginUser(res.data);
        } catch (error) {
          const msg = getApiErrorMessage(error, 'Registration Failed.');
          setErrorMsg(msg);
          alert(msg);
        } finally {
          setLoading(false);
        }
      }, 3000);
    } catch (error) {
      setLoading(false);
      const msg = getApiErrorMessage(error, 'Incorrect OTP!');
      setErrorMsg(msg);
      alert(msg);
    }
  };

  const handleDoctorLogin = async () => {
    if (!username.trim() || !secret) {
      alert('Enter Username and Password / Secret.');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await axios.post(`${API_URL}/login`, {
        username: username.trim(),
        secret,
      });
      loginUser(res.data);
    } catch (e) {
      const msg = getApiErrorMessage(e, 'Login failed.');
      setErrorMsg(msg);
      alert(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleBook = async () => {
    if (!date) return alert('Select a date');
    const selectedService = SERVICES_DATA.find((s) => s.title === service);
    setActionLoading(true);
    setErrorMsg('');
    try {
      await axios.post(
        `${API_URL}/book`,
        {
          date,
          service,
          UserId: user.id,
          totalSittings: selectedService ? selectedService.sittings : 1,
        },
        authHeaders()
      );
      alert('Booking Request Sent!');
      setActiveTab('my_appointments');
      await refreshPatientData();
    } catch (e) {
      const msg = getApiErrorMessage(e, 'Failed to book appointment.');
      setErrorMsg(msg);
      alert(msg);
    } finally {
      setActionLoading(false);
    }
  };

  const handleAccept = async (id) => {
    const time = assignTime[id];
    if (!time) return alert('Select time first.');
    const [hour, minute] = time.split(':').map(Number);
    if (hour < 9 || hour > 18 || (hour === 18 && minute > 0)) {
      return alert('⚠️ Clinic Hours: 9 AM - 6 PM.');
    }
    const formattedTime = formatTime(time);
    const currentAppt = appointments.find((a) => a.id === id);
    if (currentAppt) {
      const conflict = appointments.find(
        (a) =>
          a.id !== id &&
          a.status === 'confirmed' &&
          a.date === currentAppt.date &&
          a.time === formattedTime
      );
      if (conflict) return alert(`⚠️ Conflict: Time ${formattedTime} is already booked.`);
    }
    setActionLoading(true);
    try {
      const res = await axios.put(
        `${API_URL}/accept/${id}`,
        { time: formattedTime },
        authHeaders()
      );
      alert(res.data.message);
      await loadAdminData();
    } catch (e) {
      alert(getApiErrorMessage(e, 'Failed to confirm appointment.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleDecline = async (id) => {
    if (!window.confirm('Cancel this appointment?')) return;
    setActionLoading(true);
    try {
      await axios.put(`${API_URL}/decline/${id}`, {}, authHeaders());
      alert('Cancelled.');
      if (user.role === 'admin') await loadAdminData();
      else await refreshPatientData();
    } catch (e) {
      alert(getApiErrorMessage(e, 'Failed to cancel appointment.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Permanently delete this record?')) return;
    setActionLoading(true);
    try {
      await axios.delete(`${API_URL}/appointment/${id}`, authHeaders());
      alert('Deleted.');
      if (user.role === 'admin') await loadAdminData();
      else await refreshPatientData();
    } catch (e) {
      alert(getApiErrorMessage(e, 'Failed to delete appointment.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleTimeInput = (id, value) => setAssignTime({ ...assignTime, [id]: value });

  const handleUpdateTimings = async () => {
    if (!clinicInfo.openTime?.trim() || !clinicInfo.closeTime?.trim() || !clinicInfo.days?.trim()) {
      return alert('Please fill in opening time, closing time, and working days.');
    }
    setActionLoading(true);
    try {
      await axios.put(`${API_URL}/info`, clinicInfo, authHeaders());
      alert('Clinic Timings Updated Successfully!');
    } catch (e) {
      alert(getApiErrorMessage(e, 'Failed to update timings.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleUpdateProfile = async () => {
    if (!username.trim() || username.trim().length < 2) {
      return alert('Name must be at least 2 characters.');
    }
    setActionLoading(true);
    try {
      await axios.put(`${API_URL}/user/${user.id}`, { username, email, age }, authHeaders());
      alert('Saved!');
      setUser({ ...user, email, age, username });
    } catch (e) {
      alert(getApiErrorMessage(e, 'Failed to update profile.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleSubmitFeedback = async (apptId) => {
    if (rating === 0) return alert('Select stars');
    setActionLoading(true);
    try {
      await axios.put(`${API_URL}/feedback/${apptId}`, { rating, review }, authHeaders());
      alert('Thanks! Your feedback is saved.');
      setRating(0);
      setReview('');
      await refreshPatientData();
    } catch (e) {
      alert(getApiErrorMessage(e, 'Failed to submit feedback.'));
    } finally {
      setActionLoading(false);
    }
  };

  const toggleVisibility = async (id, currentStatus) => {
    setActionLoading(true);
    try {
      await axios.put(
        `${API_URL}/feedback-visibility/${id}`,
        { isVisible: !currentStatus },
        authHeaders()
      );
      await loadAdminData();
    } catch (e) {
      alert(getApiErrorMessage(e, 'Failed to update visibility'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleSittingComplete = async (id, nextDate = null, nextTime = null) => {
    setActionLoading(true);
    try {
      const formattedTime = nextTime ? formatTime(nextTime) : null;
      const res = await axios.put(
        `${API_URL}/complete-sitting/${id}`,
        { nextDate, nextTime: formattedTime },
        authHeaders()
      );
      alert(res.data.message);
      setNextSittingDates((prev) => ({ ...prev, [id]: '' }));
      setNextSittingTimes((prev) => ({ ...prev, [id]: '' }));
      await loadAdminData();
    } catch (e) {
      alert(getApiErrorMessage(e, 'Error updating sitting.'));
    } finally {
      setActionLoading(false);
    }
  };

  const renderAppointmentList = (list, title, color, type) => {
    let lastDate = null;
    return (
      <section className="card" style={{ borderTop: `5px solid ${color}` }} aria-label={title}>
        <h3 style={{ color, display: 'flex', alignItems: 'center', gap: 10 }}>
          {title}{' '}
          <span
            style={{
              fontSize: '0.7em',
              background: '#f1f3f5',
              padding: '2px 8px',
              borderRadius: 10,
              color: '#888',
            }}
          >
            {list.length}
          </span>
        </h3>
        {list.length === 0 ? (
          <p style={{ color: '#999', fontStyle: 'italic', marginTop: 20 }}>
            No items found for this filter.
          </p>
        ) : (
          list.map((appt) => {
            const showHeader = appt.date !== lastDate;
            lastDate = appt.date;
            return (
              <React.Fragment key={appt.id}>
                {showHeader && type !== 'feedback' && (
                  <div className="date-header">📅 {appt.date}</div>
                )}

                {type === 'feedback' ? (
                  <div style={{ borderBottom: '1px solid #eee', padding: '15px 0' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <div style={{ fontWeight: 'bold' }}>
                        {appt.User ? appt.User.username : 'Unknown'}
                      </div>
                      <div
                        style={{ color: '#ffb703', fontSize: '1.1rem' }}
                        aria-label={`Rated ${appt.rating} out of 5 stars`}
                      >
                        {'★'.repeat(appt.rating)}
                      </div>
                    </div>
                    <div style={{ color: '#555', fontStyle: 'italic', margin: '5px 0' }}>
                      "{appt.review}"
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 8 }}>
                      <span style={{ fontSize: '0.8rem', color: '#999' }}>
                        Service: {appt.service}
                      </span>
                      <button
                        type="button"
                        disabled={actionLoading}
                        aria-label={`Toggle review visibility for ${appt.User ? appt.User.username : 'patient'}`}
                        onClick={() => toggleVisibility(appt.id, appt.isVisible)}
                        style={{
                          marginLeft: 'auto',
                          padding: '5px 12px',
                          borderRadius: '20px',
                          border: 'none',
                          cursor: 'pointer',
                          fontSize: '0.8rem',
                          fontWeight: '600',
                          background: appt.isVisible ? '#2ecc71' : '#e9ecef',
                          color: appt.isVisible ? 'white' : '#666',
                        }}
                      >
                        {appt.isVisible ? '👁 Public' : '🚫 Hidden'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="appointment-row" style={{ flexWrap: 'wrap' }}>
                    <div style={{ flex: 1, minWidth: '200px' }}>
                      <div style={{ fontWeight: '700', fontSize: '1.05rem' }}>
                        {appt.User ? appt.User.username : 'Unknown'}
                      </div>
                      <div style={{ fontSize: '0.85rem', color: '#666' }}>{appt.service}</div>
                      {appt.time && (
                        <div style={{ color, fontWeight: 'bold', fontSize: '0.9rem' }}>
                          🕒 {appt.time}
                        </div>
                      )}
                      {type === 'history' && (
                        <span
                          style={{
                            fontSize: '0.75rem',
                            fontWeight: 'bold',
                            padding: '3px 8px',
                            borderRadius: '10px',
                            marginTop: 5,
                            display: 'inline-block',
                            background: appt.status === 'completed' ? '#d1e7dd' : '#f8d7da',
                            color: appt.status === 'completed' ? '#0f5132' : '#842029',
                          }}
                        >
                          {appt.status.toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 5 }}>
                      {type === 'pending' && (
                        <>
                          <input
                            type="time"
                            aria-label={`Assign time for ${appt.User ? appt.User.username : 'patient'}`}
                            onChange={(e) => handleTimeInput(appt.id, e.target.value)}
                            style={{ width: '90px', padding: 5, margin: 0, fontSize: '0.8rem' }}
                          />
                          <button
                            type="button"
                            className="btn-action accept"
                            disabled={actionLoading}
                            aria-label={`Approve appointment for ${appt.User ? appt.User.username : 'patient'}`}
                            onClick={() => handleAccept(appt.id)}
                          >
                            ✓
                          </button>
                          <button
                            type="button"
                            className="btn-action decline"
                            disabled={actionLoading}
                            aria-label={`Decline appointment for ${appt.User ? appt.User.username : 'patient'}`}
                            onClick={() => handleDecline(appt.id)}
                          >
                            ✕
                          </button>
                        </>
                      )}
                      {type === 'confirmed' && (
                        <div
                          style={{
                            marginTop: 10,
                            padding: '10px',
                            background: '#f8f9fa',
                            borderRadius: '8px',
                            width: '100%',
                          }}
                        >
                          <div
                            style={{
                              fontSize: '0.8rem',
                              marginBottom: '8px',
                              fontWeight: 'bold',
                              color: '#555',
                            }}
                          >
                            Progress: {appt.currentSitting} / {appt.totalSittings} Sittings
                          </div>

                          {appt.totalSittings - appt.currentSitting > 0 ? (
                            <div
                              style={{
                                display: 'flex',
                                gap: 8,
                                alignItems: 'center',
                                flexWrap: 'wrap',
                              }}
                            >
                              <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                                <span style={{ fontSize: '0.75rem', fontWeight: '600' }}>
                                  Next:
                                </span>
                                <input
                                  type="date"
                                  aria-label="Next sitting date"
                                  value={nextSittingDates[appt.id] || ''}
                                  onChange={(e) =>
                                    setNextSittingDates({
                                      ...nextSittingDates,
                                      [appt.id]: e.target.value,
                                    })
                                  }
                                  style={{
                                    margin: 0,
                                    padding: '4px',
                                    fontSize: '0.8rem',
                                    width: '120px',
                                  }}
                                  min={getToday()}
                                />
                                <input
                                  type="time"
                                  aria-label="Next sitting time"
                                  value={nextSittingTimes[appt.id] || ''}
                                  onChange={(e) =>
                                    setNextSittingTimes({
                                      ...nextSittingTimes,
                                      [appt.id]: e.target.value,
                                    })
                                  }
                                  style={{
                                    margin: 0,
                                    padding: '4px',
                                    fontSize: '0.8rem',
                                    width: '90px',
                                  }}
                                />
                              </div>
                              <button
                                type="button"
                                disabled={actionLoading}
                                onClick={() => {
                                  const d = nextSittingDates[appt.id];
                                  const t = nextSittingTimes[appt.id];
                                  if (!d || !t) return alert('Please select next date and time.');
                                  handleSittingComplete(appt.id, d, t);
                                }}
                                style={{
                                  padding: '6px 12px',
                                  border: 'none',
                                  borderRadius: '6px',
                                  background: '#0077b6',
                                  color: 'white',
                                  cursor: 'pointer',
                                  fontWeight: '600',
                                  fontSize: '0.8rem',
                                }}
                              >
                                Update Sitting
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={actionLoading}
                              onClick={() => handleSittingComplete(appt.id)}
                              style={{
                                padding: '6px 12px',
                                border: 'none',
                                borderRadius: '6px',
                                background: '#2ecc71',
                                color: 'white',
                                cursor: 'pointer',
                                fontWeight: '600',
                                fontSize: '0.85rem',
                                width: '100%',
                              }}
                            >
                              ✓ Final Completion
                            </button>
                          )}
                        </div>
                      )}
                      <button
                        type="button"
                        className="btn-action delete"
                        disabled={actionLoading}
                        aria-label={`Delete appointment record for ${appt.User ? appt.User.username : 'patient'}`}
                        onClick={() => handleDelete(appt.id)}
                      >
                        🗑
                      </button>
                    </div>
                  </div>
                )}
              </React.Fragment>
            );
          })
        )}
      </section>
    );
  };

  if (page === 'landing') {
    return (
      <main className="landing-container">
        <div className="landing-content">
          <h1 className="landing-title">🦷 Amrutha Dental Clinic</h1>
          <h2 className="doctor-name">Dr. Radha M.B.</h2>
          <p className="landing-subtitle-text">World-Class Dental Care & Orthodontics</p>
          <button
            type="button"
            className="btn-start"
            onClick={() => {
              setPage('auth');
              setOtpSent(false);
              setErrorMsg('');
            }}
          >
            Get Started
          </button>
        </div>
      </main>
    );
  }

  if (page === 'auth') {
    return (
      <main className="auth-container">
        <div
          className="card"
          style={{ width: '400px', textAlign: 'center', borderTop: '5px solid var(--primary)' }}
        >
          <h2 style={{ color: 'var(--primary)' }}>
            {showDoctorLogin ? 'Doctor Portal' : 'Patient Login'}
          </h2>
          <p style={{ marginBottom: 25, color: '#666' }}>
            {showDoctorLogin ? 'Secure Access Area' : 'Verify mobile to continue'}
          </p>
          {errorMsg && (
            <p role="alert" style={{ color: 'var(--danger)', fontSize: '0.85rem', marginBottom: 15 }}>
              {errorMsg}
            </p>
          )}
          <input
            aria-label="Full Name"
            placeholder={showDoctorLogin ? 'Doctor Username' : 'Full Name'}
            value={username}
            disabled={otpSent && !showDoctorLogin}
            onChange={(e) => setUsername(e.target.value)}
          />
          {!showDoctorLogin && (
            <>
              <input
                aria-label="Phone number (10 digits)"
                placeholder="Phone (10 digits)"
                value={phone}
                disabled={otpSent}
                onChange={(e) => {
                  if (!isNaN(e.target.value)) setPhone(e.target.value);
                }}
                maxLength={10}
              />
              {otpSent && (
                <input
                  aria-label="6-digit OTP"
                  placeholder="Enter 6-digit OTP"
                  value={otp}
                  onChange={(e) => {
                    if (!isNaN(e.target.value)) setOtp(e.target.value);
                  }}
                  maxLength={6}
                  style={{
                    textAlign: 'center',
                    letterSpacing: '5px',
                    fontWeight: 'bold',
                    fontSize: '1.2rem',
                    borderColor: 'var(--primary)',
                  }}
                />
              )}
              {loading ? (
                <button type="button" className="btn-primary" disabled aria-label="Loading">
                  <div className="loader"></div>
                </button>
              ) : !otpSent ? (
                <button type="button" className="btn-primary" onClick={handleSendOtp}>
                  Get OTP
                </button>
              ) : (
                <button type="button" className="btn-primary" onClick={handleVerifyAndRegister}>
                  Verify & Login
                </button>
              )}
            </>
          )}
          {showDoctorLogin && (
            <>
              <input
                type="password"
                aria-label="Doctor Secret Code"
                placeholder="Password / Secret Code"
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
              />
              <button
                type="button"
                className="btn-primary"
                disabled={loading}
                onClick={handleDoctorLogin}
              >
                {loading ? 'Signing in...' : 'Enter Dashboard'}
              </button>
            </>
          )}
          <div
            style={{
              marginTop: 25,
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '0.85rem',
            }}
          >
            <button
              type="button"
              onClick={() => setPage('landing')}
              style={{
                background: 'none',
                border: 'none',
                padding: 0,
                cursor: 'pointer',
                color: 'var(--primary)',
                fontSize: 'inherit',
              }}
            >
              ← Back
            </button>
            <button
              type="button"
              onClick={() => {
                setShowDoctorLogin(!showDoctorLogin);
                setSecret('');
                setOtp('');
                setOtpSent(false);
                setErrorMsg('');
              }}
              style={{
                background: 'none',
                border: 'none',
                padding: 0,
                cursor: 'pointer',
                color: '#666',
                fontSize: 'inherit',
              }}
            >
              {showDoctorLogin ? 'I am a Patient' : 'Doctor Login'}
            </button>
          </div>
        </div>
      </main>
    );
  }

  // --- DOCTOR DASHBOARD ---
  if (page === 'admin-home') {
    return (
      <div className="app-container">
        <nav className="navbar" aria-label="Doctor dashboard navigation">
          <span className="brand">👨‍⚕️ Amrutha Dental Clinic</span>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <input
              aria-label="Search appointments"
              placeholder="🔍 Search..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ margin: 0, width: 150, padding: '8px 10px' }}
            />

            <div
              style={{
                display: 'flex',
                gap: 5,
                alignItems: 'center',
                background: '#f8f9fa',
                padding: '5px',
                borderRadius: '8px',
                border: '1px solid #ddd',
              }}
            >
              <label htmlFor="filter-start-date" style={{ fontSize: '0.7rem', fontWeight: 'bold' }}>
                From:
              </label>
              <input
                id="filter-start-date"
                type="date"
                value={filterStartDate}
                onChange={(e) => setFilterStartDate(e.target.value)}
                style={{ width: 'auto', margin: 0, padding: '4px', fontSize: '0.8rem' }}
              />
              <label htmlFor="filter-end-date" style={{ fontSize: '0.7rem', fontWeight: 'bold' }}>
                To:
              </label>
              <input
                id="filter-end-date"
                type="date"
                value={filterEndDate}
                onChange={(e) => setFilterEndDate(e.target.value)}
                style={{ width: 'auto', margin: 0, padding: '4px', fontSize: '0.8rem' }}
              />
            </div>

            <select
              aria-label="Filter by time period"
              value={filterTimePeriod}
              onChange={(e) => setFilterTimePeriod(e.target.value)}
              style={{ margin: 0, width: 'auto', padding: '6px', fontSize: '0.8rem' }}
            >
              <option value="all">All Day</option>
              <option value="morning">Morning (AM)</option>
              <option value="afternoon">Afternoon (12-4 PM)</option>
              <option value="evening">Evening (4 PM+)</option>
            </select>

            <button
              type="button"
              onClick={() => {
                setFilterStartDate('');
                setFilterEndDate('');
                setSearchTerm('');
                setFilterTimePeriod('all');
              }}
              style={{
                padding: '6px 12px',
                border: 'none',
                background: '#e9ecef',
                borderRadius: 6,
                cursor: 'pointer',
              }}
            >
              Clear
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => loadAdminData()}
              style={{
                padding: '6px 12px',
                border: 'none',
                background: 'var(--primary)',
                color: 'white',
                borderRadius: 6,
                cursor: 'pointer',
              }}
            >
              {loading ? 'Loading...' : 'Refresh'}
            </button>
            <button type="button" className="btn-logout" onClick={handleLogout}>
              Exit
            </button>
          </div>
        </nav>

        {errorMsg && (
          <p role="alert" style={{ color: 'var(--danger)', textAlign: 'center', marginBottom: 15 }}>
            {errorMsg}
          </p>
        )}

        <div className="tabs" role="tablist" aria-label="Doctor sections" style={{ justifyContent: 'center', marginBottom: 30 }}>
          <button
            type="button"
            role="tab"
            aria-selected={doctorTab === 'requests'}
            className={`tab-btn ${doctorTab === 'requests' ? 'active' : ''}`}
            onClick={() => setDoctorTab('requests')}
          >
            Requests ({pendingAppts.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={doctorTab === 'schedule'}
            className={`tab-btn ${doctorTab === 'schedule' ? 'active' : ''}`}
            onClick={() => setDoctorTab('schedule')}
          >
            Schedule ({confirmedAppts.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={doctorTab === 'completed'}
            className={`tab-btn ${doctorTab === 'completed' ? 'active' : ''}`}
            onClick={() => setDoctorTab('completed')}
          >
            Completed ({completedAppts.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={doctorTab === 'declined'}
            className={`tab-btn ${doctorTab === 'declined' ? 'active' : ''}`}
            onClick={() => setDoctorTab('declined')}
          >
            Declined ({declinedAppts.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={doctorTab === 'feedbacks'}
            className={`tab-btn ${doctorTab === 'feedbacks' ? 'active' : ''}`}
            onClick={() => setDoctorTab('feedbacks')}
          >
            💬 Feedback
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={doctorTab === 'settings'}
            className={`tab-btn ${doctorTab === 'settings' ? 'active' : ''}`}
            onClick={() => setDoctorTab('settings')}
          >
            ⚙️ Settings
          </button>
        </div>

        <main style={{ animation: 'fadeIn 0.3s ease' }}>
          {doctorTab === 'requests' && renderAppointmentList(pendingAppts, 'Requests', '#ffb703', 'pending')}
          {doctorTab === 'schedule' &&
            renderAppointmentList(confirmedAppts, 'Confirmed Schedule', '#38b000', 'confirmed')}
          {doctorTab === 'completed' &&
            renderAppointmentList(completedAppts, 'Completed History', '#0077b6', 'history')}
          {doctorTab === 'declined' &&
            renderAppointmentList(declinedAppts, 'Declined Requests', '#d90429', 'history')}
          {doctorTab === 'feedbacks' &&
            renderAppointmentList(feedbackAppts, 'Patient Feedback', '#6f42c1', 'feedback')}

          {doctorTab === 'settings' && (
            <div
              className="card"
              style={{
                maxWidth: 700,
                margin: '0 auto',
                background: '#f0f9ff',
                border: '1px solid #bae6fd',
              }}
            >
              <h3 style={{ color: '#0284c7', marginBottom: 25 }}>⚙️ Update Clinic Timings</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                <div className="input-group">
                  <div>
                    <label
                      htmlFor="clinic-open-time"
                      style={{ fontSize: '0.85rem', fontWeight: 'bold', color: '#555' }}
                    >
                      Opens At
                    </label>
                    <input
                      id="clinic-open-time"
                      value={clinicInfo.openTime}
                      onChange={(e) => setClinicInfo({ ...clinicInfo, openTime: e.target.value })}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="clinic-close-time"
                      style={{ fontSize: '0.85rem', fontWeight: 'bold', color: '#555' }}
                    >
                      Closes At
                    </label>
                    <input
                      id="clinic-close-time"
                      value={clinicInfo.closeTime}
                      onChange={(e) => setClinicInfo({ ...clinicInfo, closeTime: e.target.value })}
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="clinic-working-days"
                    style={{ fontSize: '0.85rem', fontWeight: 'bold', color: '#555' }}
                  >
                    Working Days
                  </label>
                  <input
                    id="clinic-working-days"
                    value={clinicInfo.days}
                    onChange={(e) => setClinicInfo({ ...clinicInfo, days: e.target.value })}
                  />
                </div>
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={handleUpdateTimings}
                  className="btn-primary"
                  style={{ marginTop: 10 }}
                >
                  {actionLoading ? 'Saving...' : 'Save Updates'}
                </button>
              </div>
            </div>
          )}
        </main>
      </div>
    );
  }

  // --- PATIENT DASHBOARD ---
  return (
    <div className="app-container">
      <nav className="navbar" aria-label="Patient dashboard navigation">
        <span className="brand">🦷 Amrutha Dental Clinic</span>
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            type="button"
            disabled={loading}
            onClick={refreshPatientData}
            style={{
              background: 'white',
              color: 'var(--primary)',
              border: '2px solid var(--primary)',
              borderRadius: '50px',
              padding: '8px 20px',
              cursor: 'pointer',
              fontWeight: 'bold',
            }}
          >
            {loading ? '↻ Loading...' : '↻ Refresh Data'}
          </button>
          <button type="button" className="btn-logout" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </nav>

      {errorMsg && (
        <p role="alert" style={{ color: 'var(--danger)', textAlign: 'center', marginBottom: 15 }}>
          {errorMsg}
        </p>
      )}

      <div className="tabs" role="tablist" aria-label="Patient sections">
        {['services', 'booking', 'my_appointments', 'feedback', 'profile', 'timings', 'location'].map(
          (tab) => (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === tab}
              key={tab}
              className={`tab-btn ${activeTab === tab ? 'active' : ''}`}
              onClick={() => setActiveTab(tab)}
            >
              {tab.replace('_', ' ').charAt(0).toUpperCase() + tab.replace('_', ' ').slice(1)}
            </button>
          )
        )}
      </div>

      <main style={{ animation: 'fadeIn 0.5s ease' }}>
        {activeTab === 'services' && (
          <div className="services-grid">
            {SERVICES_DATA.map((item) => (
              <div key={item.id} className="service-item">
                <img src={item.img} className="service-img" alt={item.title} />
                <div style={{ padding: '15px' }}>
                  <h3>{item.title}</h3>
                  <p>{item.desc}</p>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      marginTop: 10,
                      fontWeight: 'bold',
                    }}
                  >
                    <span style={{ color: 'var(--success)' }}>₹{item.price}</span>
                    <span style={{ color: '#666', fontSize: '0.8rem' }}>
                      {item.sittings} Sitting(s)
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'booking' && (
          <div className="card" style={{ maxWidth: 500, margin: '0 auto' }}>
            <h2 style={{ textAlign: 'center', color: 'var(--primary)' }}>Book Appointment</h2>
            <label
              htmlFor="booking-date"
              style={{ fontWeight: '600', display: 'block', marginBottom: 5, marginTop: 15 }}
            >
              Select Date
            </label>
            <input
              id="booking-date"
              type="date"
              min={getToday()}
              max={getMaxDate()}
              value={date}
              onChange={handleDateChange}
            />
            <label
              htmlFor="booking-service"
              style={{ fontWeight: '600', display: 'block', marginBottom: 5 }}
            >
              Select Service
            </label>
            <select id="booking-service" value={service} onChange={(e) => setService(e.target.value)}>
              {SERVICES_DATA.map((s) => (
                <option key={s.id} value={s.title}>
                  {s.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn-primary"
              disabled={actionLoading}
              onClick={handleBook}
              style={{ marginTop: 20 }}
            >
              {actionLoading ? 'Booking...' : 'Confirm Booking'}
            </button>
          </div>
        )}

        {activeTab === 'my_appointments' && (
          <div className="card">
            <h2 style={{ marginBottom: 20 }}>My History</h2>
            {myAppointments.length === 0 ? (
              <p style={{ color: '#999' }}>No records found.</p>
            ) : (
              myAppointments.map((appt) => (
                <div
                  key={appt.id}
                  style={{
                    padding: 20,
                    borderRadius: 12,
                    marginBottom: 15,
                    position: 'relative',
                    background:
                      appt.status === 'confirmed'
                        ? '#eefbf3'
                        : appt.status === 'completed'
                        ? '#d1e7dd'
                        : '#fff5f5',
                    borderLeft: `5px solid ${
                      appt.status === 'confirmed'
                        ? 'var(--success)'
                        : appt.status === 'completed'
                        ? '#0f5132'
                        : 'var(--danger)'
                    }`,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <strong style={{ fontSize: '1.1rem' }}>{appt.service}</strong>
                    <span style={{ fontWeight: 'bold', color: '#555' }}>{appt.date}</span>
                  </div>
                  <div
                    style={{
                      marginTop: 10,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <span
                      className="status-badge"
                      style={{
                        background:
                          appt.status === 'confirmed'
                            ? 'var(--success)'
                            : appt.status === 'completed'
                            ? '#0f5132'
                            : 'var(--danger)',
                        color: 'white',
                      }}
                    >
                      {appt.status.toUpperCase()}
                    </span>
                    {(appt.status === 'confirmed' || appt.status === 'completed') && (
                      <span style={{ color: 'var(--success)', fontWeight: 'bold' }}>
                        ✅ {appt.time}
                      </span>
                    )}
                  </div>

                  {appt.rating > 0 && (
                    <div
                      style={{
                        marginTop: 15,
                        padding: '10px',
                        background: 'rgba(255,255,255,0.6)',
                        borderRadius: '8px',
                        border: '1px dashed #ccc',
                      }}
                    >
                      <div style={{ fontSize: '0.85rem', fontWeight: 'bold', color: '#555' }}>
                        Your Feedback:
                      </div>
                      <div style={{ color: '#ffb703', letterSpacing: '1px' }}>
                        {'★'.repeat(appt.rating)}
                      </div>
                      <div style={{ fontStyle: 'italic', color: '#666', fontSize: '0.9rem' }}>
                        "{appt.review}"
                      </div>
                    </div>
                  )}

                  <div
                    style={{
                      marginTop: 15,
                      paddingTop: 10,
                      borderTop: '1px solid rgba(0,0,0,0.05)',
                      display: 'flex',
                      justifyContent: 'flex-end',
                      gap: 10,
                    }}
                  >
                    {appt.status === 'pending' && (
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => handleDecline(appt.id)}
                        style={{
                          background: 'transparent',
                          color: '#d90429',
                          border: '1px solid #d90429',
                          padding: '5px 12px',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          fontSize: '0.85rem',
                        }}
                      >
                        ✕ Cancel Request
                      </button>
                    )}
                    {(appt.status === 'cancelled' || appt.status === 'completed') && (
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => handleDelete(appt.id)}
                        style={{
                          background: '#f1f3f5',
                          color: '#adb5bd',
                          border: 'none',
                          padding: '5px 12px',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          fontSize: '0.85rem',
                        }}
                      >
                        🗑 Delete Entry
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'feedback' && (
          <div style={{ maxWidth: 800, margin: '0 auto' }}>
            <div className="card" style={{ textAlign: 'center', marginBottom: 30 }}>
              <h2>Rate Your Experience</h2>
              {myAppointments.filter((a) => a.status === 'completed' && a.rating === 0).length ===
              0 ? (
                <div style={{ padding: 20, color: '#888' }}>
                  No recent completed appointments to rate.
                </div>
              ) : (
                myAppointments
                  .filter((a) => a.status === 'completed' && a.rating === 0)
                  .slice(0, 1)
                  .map((appt) => (
                    <div
                      key={appt.id}
                      style={{
                        background: '#f8f9fa',
                        padding: 25,
                        borderRadius: 15,
                        marginTop: 20,
                      }}
                    >
                      <h3>How was your {appt.service}?</h3>
                      <div
                        role="radiogroup"
                        aria-label="Star rating"
                        style={{
                          fontSize: '3rem',
                          color: '#ffb703',
                          cursor: 'pointer',
                          margin: '20px 0',
                        }}
                      >
                        {[1, 2, 3, 4, 5].map((star) => (
                          <span
                            key={star}
                            role="radio"
                            tabIndex={0}
                            aria-checked={rating === star}
                            aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
                            onClick={() => setRating(star)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setRating(star);
                              }
                            }}
                          >
                            {star <= rating ? '★' : '☆'}
                          </span>
                        ))}
                      </div>
                      <textarea
                        aria-label="Write a short review"
                        placeholder="Write a short review..."
                        value={review}
                        onChange={(e) => setReview(e.target.value)}
                        style={{ width: '100%', minHeight: 100 }}
                      />
                      <button
                        type="button"
                        className="btn-primary"
                        disabled={actionLoading}
                        onClick={() => handleSubmitFeedback(appt.id)}
                        style={{ marginTop: 20 }}
                      >
                        {actionLoading ? 'Submitting...' : 'Submit Feedback'}
                      </button>
                    </div>
                  ))
              )}
            </div>
            <h3 style={{ textAlign: 'center', marginBottom: 20, color: 'var(--primary)' }}>
              What Others Say
            </h3>
            <div className="dashboard-grid">
              {publicReviews.length === 0 ? (
                <p style={{ textAlign: 'center', width: '100%', color: '#999' }}>
                  No public reviews yet.
                </p>
              ) : (
                publicReviews.map((rev) => (
                  <div key={rev.id} className="card" style={{ padding: 20, marginBottom: 0 }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        marginBottom: 10,
                      }}
                    >
                      <strong style={{ fontSize: '1.1rem' }}>
                        {rev.User ? rev.User.username : 'Patient'}
                      </strong>
                      <span style={{ color: '#ffb703', letterSpacing: '2px' }}>
                        {'★'.repeat(rev.rating)}
                      </span>
                    </div>
                    <p style={{ color: '#555', fontStyle: 'italic', lineHeight: '1.5' }}>
                      "{rev.review}"
                    </p>
                    <div
                      style={{
                        textAlign: 'right',
                        fontSize: '0.75rem',
                        color: '#aaa',
                        marginTop: 10,
                      }}
                    >
                      {new Date(rev.updatedAt).toLocaleDateString()}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === 'profile' && (
          <div className="card" style={{ maxWidth: 500, margin: '0 auto' }}>
            <h2 style={{ textAlign: 'center' }}>My Profile</h2>
            <input
              aria-label="Phone number"
              value={user.phone}
              disabled
              style={{ background: '#f1f2f6', color: '#636e72' }}
            />
            <input
              aria-label="Full Name"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
            <div className="input-group">
              <div>
                <input
                  aria-label="Age"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  type="number"
                  placeholder="Age"
                />
              </div>
              <div>
                <input
                  aria-label="Email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  type="email"
                  placeholder="Email"
                />
              </div>
            </div>
            <button
              type="button"
              className="btn-primary"
              disabled={actionLoading}
              onClick={handleUpdateProfile}
            >
              {actionLoading ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        )}

        {activeTab === 'timings' && (
          <div className="card" style={{ maxWidth: 600, margin: '0 auto', textAlign: 'center' }}>
            <h2 style={{ marginBottom: 30, color: 'var(--primary)' }}>🕒 Clinic Hours</h2>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 20,
                fontSize: '1.1rem',
                textAlign: 'left',
                padding: '0 20px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  borderBottom: '1px solid #eee',
                  paddingBottom: 15,
                }}
              >
                <strong style={{ color: '#2c3e50' }}>Working Days</strong>
                <span style={{ color: 'var(--primary)', fontWeight: '600' }}>
                  {clinicInfo.days}
                </span>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  borderBottom: '1px solid #eee',
                  paddingBottom: 15,
                }}
              >
                <strong style={{ color: '#2c3e50' }}>Hours</strong>
                <span style={{ color: 'var(--success)', fontWeight: '600' }}>
                  {clinicInfo.openTime} - {clinicInfo.closeTime}
                </span>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  color: 'var(--danger)',
                }}
              >
                <strong>Sunday</strong>
                <span style={{ fontWeight: '600' }}>Closed</span>
              </div>
            </div>
            <div style={{ marginTop: 30, fontSize: '0.9rem', color: '#95a5a6' }}>
              <p>Emergency cases may be considered on holidays via prior appointment.</p>
            </div>
          </div>
        )}

        {activeTab === 'location' && (
          <div className="card" style={{ maxWidth: 800, margin: '0 auto', textAlign: 'center' }}>
            <h2>📍 Visit Us</h2>
            <p style={{ marginBottom: 20 }}>
              <strong>Address:</strong>
              <br />
              {clinicInfo.address}
            </p>
            <div
              style={{
                position: 'relative',
                paddingBottom: '56.25%',
                height: 0,
                overflow: 'hidden',
                borderRadius: 15,
                marginBottom: 20,
              }}
            >
              <iframe
                title="Clinic Location"
                src="https://maps.google.com/maps?q=Amrutha+Dental+Clinic+Chitradurga&t=&z=13&ie=UTF8&iwloc=&output=embed"
                style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', border: 0 }}
                allowFullScreen=""
                loading="lazy"
              ></iframe>
            </div>
            <button
              type="button"
              className="btn-primary"
              onClick={() =>
                window.open(
                  'https://maps.google.com/?cid=7341811071874675310&g_mp=CiVnb29nbGUubWFwcy5wbGFjZXMudjEuUGxhY2VzLkdldFBsYWNl',
                  '_blank'
                )
              }
            >
              Get Directions ↗
            </button>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
