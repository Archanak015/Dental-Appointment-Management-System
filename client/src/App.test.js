import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import axios from 'axios';
import App from './App';

jest.mock('axios');

describe('Amrutha Dental Clinic Frontend', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
    window.alert = jest.fn();
    window.confirm = jest.fn(() => true);
  });

  test('renders landing page and navigates to patient login', () => {
    render(<App />);
    expect(screen.getByText(/Amrutha Dental Clinic/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Get Started/i }));
    expect(screen.getByText(/Patient Login/i)).toBeInTheDocument();
  });

  test('patient can request OTP, view services, book appointment, and check clinic hours', async () => {
    axios.post.mockImplementation((url) => {
      if (url.endsWith('/send-otp')) {
        return Promise.resolve({
          data: { success: true, message: 'Demo Mode: Use OTP 123456', demoMode: true },
        });
      }
      if (url.endsWith('/verify-otp')) {
        return Promise.resolve({ data: { success: true } });
      }
      if (url.endsWith('/register')) {
        return Promise.resolve({
          data: { id: 1, username: 'Archana', phone: '+919876543210', role: 'patient', token: 'jwt-1' },
        });
      }
      if (url.endsWith('/book')) {
        return Promise.resolve({ data: { id: 10, date: '2026-12-16', service: 'General Checkup', status: 'pending' } });
      }
      return Promise.resolve({ data: {} });
    });

    axios.get.mockImplementation((url) => {
      if (url.endsWith('/info')) {
        return Promise.resolve({
          data: { openTime: '09:00 AM', closeTime: '06:00 PM', days: 'Mon - Sat', address: 'Chitradurga' },
        });
      }
      if (url.endsWith('/reviews')) return Promise.resolve({ data: [] });
      if (url.includes('/my-appointments/')) {
        return Promise.resolve({
          data: [{ id: 10, date: '2026-12-16', service: 'General Checkup', status: 'completed', rating: 0 }],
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

    fireEvent.click(screen.getByRole('tab', { name: /timings/i }));
    expect(screen.getByText(/09:00 AM - 06:00 PM/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /booking/i }));
    fireEvent.change(screen.getByLabelText(/Select Date/i), { target: { value: '2026-12-16' } });
    fireEvent.click(screen.getByRole('button', { name: /Confirm Booking/i }));
    await waitFor(() => expect(axios.post).toHaveBeenCalledWith(expect.stringContaining('/book'), expect.any(Object), expect.any(Object)));
  });

  test('doctor can sign in and see pending requests', async () => {
    axios.post.mockResolvedValueOnce({
      data: { id: 2, username: 'Dr. Radha', phone: '+919999999999', role: 'admin', token: 'jwt-admin' },
    });
    axios.get.mockImplementation((url) => {
      if (url.endsWith('/appointments')) {
        return Promise.resolve({
          data: [{ id: 1, date: '2026-12-16', service: 'Root Canal', status: 'pending', User: { username: 'Archana' } }],
        });
      }
      return Promise.resolve({ data: { openTime: '09:00 AM', closeTime: '06:00 PM', days: 'Mon - Sat' } });
    });

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Get Started/i }));
    fireEvent.click(screen.getByRole('button', { name: /Doctor Login/i }));
    fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: 'Dr. Radha' } });
    fireEvent.change(screen.getByLabelText(/Doctor Secret Code/i), { target: { value: 'secret' } });
    fireEvent.click(screen.getByRole('button', { name: /Enter Dashboard/i }));

    await waitFor(() => expect(screen.getByText(/Confirmed|Requests \(1\)/i)).toBeInTheDocument());
    expect(screen.getByText('Archana')).toBeInTheDocument();
  });
});
