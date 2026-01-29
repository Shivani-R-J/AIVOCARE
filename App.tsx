
import React, { useState, useEffect, useCallback } from 'react';
import { User, UserRole, SOSEvent, SOSStatus, Booking, BookingStatus, Prescription, EmergencyContact, Notification } from './types';
import Login from './components/Login';
import PatientDashboard from './components/PatientDashboard';
import DoctorDashboard from './components/DoctorDashboard';
import SetupContacts from './components/SetupContacts';
import { Toaster, toast } from 'react-hot-toast';

// Modular Services
import { db } from './config/db';
import { SOSService } from './modules/sos/sos.service';
import { BookingService } from './modules/bookings/booking.service';

const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [emergencyAlertForMe, setEmergencyAlertForMe] = useState<SOSEvent | null>(null);

  // Sync with DB
  const refresh = () => setRefreshTrigger(prev => prev + 1);

  useEffect(() => {
    const users = db.getUsers();
    setAllUsers(users);

    const activeSession = localStorage.getItem('aivocare_current_user');
    if (activeSession) {
      const parsed = JSON.parse(activeSession);
      const user = users.find(u => u.id === parsed.id) || parsed;
      setCurrentUser(user);
    }
  }, [refreshTrigger]);

  // GLOBAL SOS MONITOR: Checks if current user is an emergency contact for anyone in distress
  useEffect(() => {
    if (!currentUser) return;

    const interval = setInterval(() => {
      const allSOS = db.getSOS();
      const allRegisteredUsers = db.getUsers();
      
      // Find active SOS events
      const activeEvents = allSOS.filter(sos => sos.status === SOSStatus.ACTIVE);
      
      for (const event of activeEvents) {
        // Skip if I am the one who triggered it
        if (event.patientId === currentUser.id) continue;

        // Find the user who triggered the SOS
        const distressedUser = allRegisteredUsers.find(u => u.id === event.patientId);
        
        // Check if I am in their contacts (by email or name)
        const isMeInCircle = distressedUser?.emergencyContacts?.some(contact => 
          contact.phone === currentUser.email || 
          contact.name.toLowerCase() === currentUser.name.toLowerCase()
        );

        if (isMeInCircle) {
          setEmergencyAlertForMe(event);
          if ('vibrate' in navigator) navigator.vibrate([100, 30, 100, 30, 100, 30, 100]);
          break; // Show one alert at a time
        }
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [currentUser]);

  const handleLogin = (email: string, name: string, role: UserRole, specialty?: string) => {
    let user = db.getUsers().find(u => u.email.toLowerCase() === email.toLowerCase());
    
    if (!user) {
      user = {
        id: Math.random().toString(36).substr(2, 9),
        name,
        email,
        role,
        specialty: role === UserRole.DOCTOR ? (specialty || 'General Practitioner') : undefined,
        emergencyContacts: [],
        hasCompletedSetup: false
      };
      db.saveUser(user);
    }
    setCurrentUser(user);
    localStorage.setItem('aivocare_current_user', JSON.stringify(user));
    toast.success(`Welcome back, ${user.name}`);
    refresh();
  };

  const handleCompleteSetup = (contacts: EmergencyContact[]) => {
    if (!currentUser) return;
    const updatedUser = { ...currentUser, emergencyContacts: contacts, hasCompletedSetup: true };
    db.saveUser(updatedUser);
    setCurrentUser(updatedUser);
    localStorage.setItem('aivocare_current_user', JSON.stringify(updatedUser));
    toast.success("Security Circle Established!");
    refresh();
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem('aivocare_current_user');
  };

  const triggerSOS = useCallback((method: SOSEvent['triggerMethod'] = 'APP_BUTTON') => {
    if (!currentUser) return;
    const event = SOSService.trigger(currentUser, method);
    if (event) {
      toast.error("SOS ACTIVATED! Medical teams and family alerted.", { duration: 5000 });
      refresh();
    }
  }, [currentUser]);

  const updateSOSStatus = (id: string, status: SOSStatus, doctorId?: string) => {
    SOSService.updateStatus(id, status, doctorId);
    refresh();
    if (status === SOSStatus.RESOLVED) toast.success("Emergency resolved.");
  };

  const updateBookingStatus = (id: string, status: BookingStatus) => {
    BookingService.updateStatus(id, status);
    refresh();
  };

  const addBooking = (booking: Booking) => {
    BookingService.create(booking);
    refresh();
  };

  const addPrescription = (p: Prescription) => {
    db.savePrescription(p);
    refresh();
  };

  if (!currentUser) return <Login onLogin={handleLogin} existingUsers={allUsers} />;

  if (currentUser.role === UserRole.PATIENT && !currentUser.hasCompletedSetup) {
    return <SetupContacts onComplete={handleCompleteSetup} />;
  }

  const registeredDoctors = allUsers.filter(u => u.role === UserRole.DOCTOR);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* FAMILY/FRIEND RESPONDER OVERLAY */}
      {emergencyAlertForMe && (
        <div className="fixed inset-0 z-[1000] bg-red-600/95 backdrop-blur-xl flex items-center justify-center p-6 text-white text-center animate-in fade-in zoom-in-95 duration-500">
          <div className="max-w-sm w-full">
            <div className="w-24 h-24 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-6 border-4 border-white animate-bounce">
              <i className="fas fa-user-shield text-4xl"></i>
            </div>
            <h2 className="text-[10px] font-black uppercase tracking-[0.3em] text-red-100 mb-2">Security Circle Alert</h2>
            <h1 className="text-4xl font-black italic tracking-tighter mb-4 uppercase">{emergencyAlertForMe.patientName} NEEDS HELP!</h1>
            <p className="text-sm font-medium leading-relaxed opacity-90 mb-10">
              You are listed as an Emergency Contact. An SOS signal was triggered via {emergencyAlertForMe.triggerMethod}.
            </p>
            
            <div className="bg-black/20 p-6 rounded-3xl mb-8 border border-white/10">
              <p className="text-[10px] font-black uppercase tracking-widest text-red-200 mb-2">Live Coordinates</p>
              <p className="font-mono text-sm">{emergencyAlertForMe.location.lat.toFixed(4)}, {emergencyAlertForMe.location.lng.toFixed(4)}</p>
              <a 
                href={`https://www.google.com/maps?q=${emergencyAlertForMe.location.lat},${emergencyAlertForMe.location.lng}`}
                target="_blank"
                rel="noreferrer"
                className="mt-4 block bg-white text-red-600 py-3 rounded-2xl font-black text-xs uppercase"
              >
                Track Live Location
              </a>
            </div>

            <button 
              onClick={() => setEmergencyAlertForMe(null)}
              className="w-full bg-white/10 hover:bg-white/20 py-4 rounded-2xl font-bold transition-all text-xs uppercase"
            >
              Close Alert
            </button>
          </div>
        </div>
      )}

      <nav className="bg-white border-b border-slate-200 px-4 py-3 sticky top-0 z-50 shadow-sm flex justify-between items-center">
        <div className="flex items-center gap-2">
          <div className="bg-blue-600 p-2 rounded-lg">
            <i className="fas fa-hand-holding-medical text-white text-xl"></i>
          </div>
          <span className="font-bold text-xl text-slate-800 tracking-tight">AIVOCARE</span>
        </div>
        <div className="flex items-center gap-4">
          <button onClick={handleLogout} className="text-slate-400 hover:text-red-600 transition-colors p-2">
            <i className="fas fa-power-off"></i>
          </button>
        </div>
      </nav>

      <main className="flex-1 max-w-lg mx-auto w-full p-4 pb-24">
        {currentUser.role === UserRole.PATIENT ? (
          <PatientDashboard 
            user={currentUser} 
            doctors={registeredDoctors}
            onTriggerSOS={triggerSOS} 
            bookings={BookingService.getForPatient(currentUser.id)}
            prescriptions={db.getPrescriptions().filter(p => p.patientId === currentUser.id)}
            notifications={db.getNotifications().filter(n => n.userId === currentUser.id)}
            onAddBooking={addBooking}
            onAddPrescription={addPrescription}
            activeSOS={db.getSOS().find(e => e.patientId === currentUser.id && e.status !== SOSStatus.RESOLVED)}
          />
        ) : (
          <DoctorDashboard 
            user={currentUser} 
            sosEvents={db.getSOS()} 
            onUpdateSOSStatus={updateSOSStatus}
            bookings={BookingService.getForDoctor(currentUser.id)}
            onUpdateBookingStatus={updateBookingStatus}
          />
        )}
      </main>
      <Toaster position="bottom-center" />
    </div>
  );
};

export default App;
