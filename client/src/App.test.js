import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import axios from 'axios';
import App from './App';

jest.mock('axios', () => ({
  get: jest.fn(),
  post: jest.fn(),
  put: jest.fn(),
  delete: jest.fn(),
  defaults: { headers: { common: {} } },
  interceptors: {
    response: {
      use: jest.fn(() => 1),
      eject: jest.fn(),
    },
  },
}));

describe('Amrutha Dental Clinic Frontend QA Suite', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
    window.alert = jest.fn();
    window.confirm = jest.fn(() => true);
  });

  test('renders landing page, validates empty patient fields, and handles invalid OTP', async () => {
    render(<App />);
    expect(screen.getByText(/Amrutha Dental Clinic/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Get Started/i }));
    expect(screen.getByText(/Patient Login/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Get OTP/i }));
    expect(window.alert).toHaveBeenCalledWith('Please fill in both Name and Phone Number.');

    axios.post.mockResolvedValueOnce({
      data: { success: true, message: 'Demo Mode: Use OTP 123456', demoMode: true },
    });
    axios.post.mockRejectedValueOnce({
      response: { data: { message: 'Invalid or Expired OTP' } },
    });

    fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: 'Archana' } });
    fireEvent.change(screen.getByLabelText(/Phone number/i), { target: { value: '9876543210' } });
    fireEvent.click(screen.getByRole('button', { name: /Get OTP/i }));

    await waitFor(() => expect(screen.getByLabelText(/6-digit OTP/i)).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText(/6-digit OTP/i), { target: { value: '000000' } });
    fireEvent.click(screen.getByRole('button', { name: /Verify & Login/i }));

    await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Invalid or Expired OTP'));
  });

  test('patient can log in with OTP, book, submit feedback, view clinic hours, and log out', async () => {
    axios.post.mockImplementation((url) => {
      if (url.endsWith('/send-otp')) {
        return Promise.resolve({
          data: { success: true, message: 'Demo Mode: Use OTP 123456', demoMode: true },
        });
      }
      if (url.endsWith('/verify-otp')) {
        return Promise.resolve({ data: { success: true, verificationToken: 'v-tok-1' } });
      }
      if (url.endsWith('/register')) {
        return Promise.resolve({
          data: { id: 1, username: 'Archana', phone: '+919876543210', role: 'patient', token: 'jwt-1' },
        });
      }
      if (url.endsWith('/book')) {
        return Promise.resolve({ data: { id: 10, date: '2026-12-21', service: 'General Checkup', status: 'pending' } });
      }
      return Promise.resolve({ data: {} });
    });

    axios.put.mockResolvedValue({ data: { message: 'Feedback Submitted' } });
    axios.get.mockImplementation((url) => {
      if (url.endsWith('/info')) {
        return Promise.resolve({
          data: { openTime: '09:00 AM', closeTime: '06:00 PM', days: 'Mon - Sat', address: 'Chitradurga' },
        });
      }
      if (url.endsWith('/reviews')) return Promise.resolve({ data: [] });
      if (url.includes('/my-appointments/')) {
        return Promise.resolve({
          data: [{ id: 10, date: '2026-12-21', service: 'General Checkup', status: 'completed', rating: 0 }],
        });
      }
      return Promise.resolve({ data: [] });
    });

    jest.useFakeTimers();
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Get Started/i }));
    fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: 'Archana' } });
    fireEvent.change(screen.getByLabelText(/Phone number/i), { target: { value: '9876543210' } });
    fireEvent.click(screen.getByRole('button', { name: /Get OTP/i }));

    await waitFor(() => expect(screen.getByLabelText(/6-digit OTP/i)).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText(/6-digit OTP/i), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: /Verify & Login/i }));

    await waitFor(() => expect(axios.post).toHaveBeenCalledWith(expect.stringContaining('/verify-otp'), expect.any(Object)));
    jest.advanceTimersByTime(3000);

    await waitFor(() => expect(screen.getByRole('tab', { name: /booking/i })).toBeInTheDocument());
    jest.useRealTimers();

    expect(localStorage.getItem('dental_token')).toBe('jwt-1');

    fireEvent.click(screen.getByRole('tab', { name: /timings/i }));
    expect(screen.getByText(/09:00 AM - 06:00 PM/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /feedback/i }));
    fireEvent.click(screen.getByRole('radio', { name: /Rate 5 stars/i }));
    fireEvent.change(screen.getByLabelText(/Write a short review/i), { target: { value: 'Great care!' } });
    fireEvent.click(screen.getByRole('button', { name: /Submit Feedback/i }));
    await waitFor(() => expect(axios.put).toHaveBeenCalledWith(expect.stringContaining('/feedback/10'), { rating: 5, review: 'Great care!' }, expect.any(Object)));

    fireEvent.click(screen.getByRole('button', { name: /Logout/i }));
    expect(localStorage.getItem('dental_token')).toBeNull();
    expect(screen.getByRole('button', { name: /Get Started/i })).toBeInTheDocument();
  });

  test('doctor session persists across reload and supports updating clinic timings', async () => {
    localStorage.setItem('dental_token', 'jwt-admin');
    localStorage.setItem('dental_user', JSON.stringify({ id: 2, username: 'admin', role: 'admin' }));

    axios.get.mockImplementation((url) => {
      if (url.endsWith('/appointments')) {
        return Promise.resolve({
          data: [{ id: 1, date: '2026-12-21', service: 'Root Canal', status: 'pending', User: { username: 'Archana' } }],
        });
      }
      return Promise.resolve({ data: { openTime: '09:00 AM', closeTime: '06:00 PM', days: 'Mon - Sat' } });
    });
    axios.put.mockResolvedValueOnce({ data: { openTime: '08:30 AM', closeTime: '06:00 PM', days: 'Mon - Sat' } });

    render(<App />);
    await waitFor(() => expect(screen.getByText('Archana')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('tab', { name: /Settings/i }));
    fireEvent.change(screen.getByLabelText(/Opens At/i), { target: { value: '08:30 AM' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Updates/i }));
    await waitFor(() => expect(axios.put).toHaveBeenCalledWith(expect.stringContaining('/info'), expect.objectContaining({ openTime: '08:30 AM' }), expect.any(Object)));
  });
});
