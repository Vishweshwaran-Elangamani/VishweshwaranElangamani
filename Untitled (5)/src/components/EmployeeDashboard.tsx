import React, { useState, useEffect } from 'react';

// Track dialog shown per user for this session (global, not reset on refresh)
const passwordDialogSession: { [userId: number]: boolean } = {};
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Textarea } from "./ui/textarea";
import { Badge } from "./ui/badge";
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarTrigger } from "./ui/sidebar";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "./ui/dialog";
import { LogOut, User, Briefcase, FileText, DollarSign, Key, Upload, CheckCircle, Clock, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { api } from "./ui/api";

interface User {
  id: number | string;
  name?: string;
  role?: string;
  project?: string;
  workplace?: string;
  designation?: string;
  email?: string;
  firstLogin?: boolean;
}

export function EmployeeDashboard({
  user,
  data,
  updateData,
  updateCurrentUser,
  onLogout
}: {
  user: User;
  data: any;
  updateData: (data: any) => void;
  updateCurrentUser: (user: User) => void;
  onLogout: () => void;
}) {

  // Defensive: always use arrays/objects, never undefined
  const users = (data && data.users) ? data.users : [];
  const jobs = (data && data.jobs) ? data.jobs : [];
  const referrals = (data && data.referrals) ? data.referrals : [];
  const referralLimits = (data && data.referralLimits) ? data.referralLimits : {};
  const earnings = (data && data.earnings) ? data.earnings : [];

  // Resolve a currentUser from backend data.users first, fallback to the passed-in user prop
  const currentUser = users.find((u: any) => u?.id?.toString() === user?.id?.toString()) ?? user;

  // Debug: log referralLimits mapping and user id on every render
  React.useEffect(() => {
    console.log('EmployeeDashboard referralLimits:', referralLimits, 'currentUser.id:', currentUser?.id);
    const userLimit = referralLimits[currentUser?.id] ?? 5;
    console.log('EmployeeDashboard userLimit:', userLimit);
  }, [referralLimits, currentUser?.id]);

  const [activeView, setActiveView] = useState('profile');
  // Only show password dialog once after login, not on every refresh
  // Show password dialog only on initial login, never on refresh, persist across tabs
  const passwordDialogKey = `passwordDialogShown_${currentUser?.id}`;
  const [isPasswordDialogOpen, setIsPasswordDialogOpen] = useState(() => {
    if (currentUser?.firstLogin && !localStorage.getItem(passwordDialogKey)) {
      localStorage.setItem(passwordDialogKey, 'true');
      return true;
    }
    return false;
  });
  // Reset dialog shown flag on logout
  const handleLogoutWrapper = () => {
    // remove flag for current backend-backed user id
    localStorage.removeItem(passwordDialogKey);
    onLogout();
  };
  const [passwordForm, setPasswordForm] = useState({ current: '', new: '', confirm: '' });
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [referralForm, setReferralForm] = useState<ReferralForm>({
    candidateName: '',
    currentCompany: '',
    candidateEmail: '',
    resume: null
  });

  interface Referral {
    id: number | string;
    employeeId: number | string;
    candidateName: string;
    currentCompany: string;
    candidateEmail: string;
    jobId: number | string;
    status: string;
    interviewDateTime?: string;
    submittedAt?: string;
  }

  // derive referrals for the resolved backend-backed user
  const userReferrals: Referral[] = referrals.filter((r: Referral) => r.employeeId === currentUser?.id);
  // Always use the latest referral limit from backend
  const userLimit = referralLimits[currentUser?.id] ?? 5;
  // Debug: log the userLimit value
  console.log('EmployeeDashboard userLimit:', userLimit);

  // Small UI helpers / derived values to make the page feel populated
  const getInitials = (name?: string) =>
    (name || '')
      .split(' ')
      .filter(Boolean)
      .map(n => n[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();

  const confirmedCount = userReferrals.filter(r => (r.status || '').toLowerCase() === 'confirmed').length;
  const recentActivity = userReferrals.slice(-3).reverse(); // last 3 referrals
  const recentJobs = (jobs || []).slice(0, 3);

  interface Referral {
    id: number | string;
    employeeId: number | string;
    candidateName: string;
    currentCompany: string;
    candidateEmail: string;
    jobId: number | string;
    status: string;
    interviewDateTime?: string;
    submittedAt?: string;
  }

  interface UserEarning {
    id: number | string;
    referralId: number | string;
    amount: number;
    date: string;
  }

  const userEarnings: UserEarning[] = earnings.filter((e: UserEarning) => {
    const referral: Referral | undefined = referrals.find((r: Referral) => r.id === e.referralId && r.employeeId === currentUser?.id);
    return referral && referral.status === "Confirmed";
  });
  interface Earning {
    id: number | string;
    referralId: number | string;
    amount: number;
    date: string;
  }

  const totalEarnings: number = userEarnings.reduce((sum: number, e: Earning) => sum + e.amount, 0);

  interface PasswordForm {
    current: string;
    new: string;
    confirm: string;
  }

  interface HandlePasswordChangeEvent extends React.FormEvent<HTMLFormElement> {}

  const handlePasswordChange = (e: HandlePasswordChangeEvent): void => {
    e.preventDefault();
    if (passwordForm.new !== passwordForm.confirm) {
      toast.error('Passwords do not match');
      return;
    }
    if (passwordForm.new.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }
    api.changeEmployeePassword(
      Number(currentUser?.id),
      passwordForm.current,
      passwordForm.new,
      passwordForm.confirm
    ).then(() => {
      // update the resolved currentUser so UI receives project/designation/workplace together with updated password/firstLogin
      const updatedUser = { ...currentUser, password: passwordForm.new, firstLogin: false };
      updateCurrentUser(updatedUser);
      setPasswordForm({ current: '', new: '', confirm: '' });
      setIsPasswordDialogOpen(false);
      localStorage.setItem(passwordDialogKey, 'true');
      toast.success('Password updated successfully!');
    }).catch((err: { message?: string }) => {
      toast.error('Failed to update password: ' + (err && err.message ? err.message : ''));
    });
  };

  interface ReferralForm {
    candidateName: string;
    currentCompany: string;
    candidateEmail: string;
    resume: File | null;
  }

  interface Job {
    id: number | string;
    title: string;
    referralBonus?: number;
    description?: string;
  }

  interface User {
    id: number | string;
    name?: string;
    role?: string;
    project?: string;
    workplace?: string;
    designation?: string;
    email?: string;
    firstLogin?: boolean;
  }

  interface ReferralSubmitEvent extends React.FormEvent<HTMLFormElement> {}

  const handleReferralSubmit = async (
    e: ReferralSubmitEvent
  ): Promise<void> => {
    e.preventDefault();
    // Validation: ensure within limit, resume is provided and is PDF, candidate fields lengths
    if (userReferrals.length >= userLimit) {
      toast.error(`You have reached your referral limit of ${userLimit}`);
      return;
    }
    if (!referralForm.candidateName || referralForm.candidateName.trim().length === 0) {
      toast.error('Candidate name is required');
      return;
    }
    if (referralForm.candidateName.length > 100) {
      toast.error('Candidate name must be at most 100 characters');
      return;
    }
    if (!referralForm.candidateEmail || referralForm.candidateEmail.trim().length === 0) {
      toast.error('Candidate email is required');
      return;
    }
    if ((referralForm.candidateEmail || '').length > 200) {
      toast.error('Candidate email must be at most 200 characters');
      return;
    }
    if (!referralForm.resume) {
      toast.error('Please upload a PDF resume.');
      return;
    }
    const allowedTypes = ['application/pdf'];
    if (referralForm.resume && !allowedTypes.includes(referralForm.resume.type)) {
      toast.error('Resume must be a PDF file');
      return;
    }
    const formData = new FormData();
    formData.append('candidateName', referralForm.candidateName);
    formData.append('currentCompany', referralForm.currentCompany);
    formData.append('candidateEmail', referralForm.candidateEmail);
    if (!selectedJob) {
      toast.error('No job selected for referral.');
      return;
    }
    formData.append('jobId', (selectedJob as Job).id.toString());
    formData.append('employeeId', currentUser?.id?.toString() ?? '');
    formData.append('resume', referralForm.resume);
    try {
      await fetch('http://localhost:5019/api/employee/referral-with-pdf', {
        method: 'POST',
        body: formData
      });
      setReferralForm({
        candidateName: '',
        currentCompany: '',
        candidateEmail: '',
        resume: null
      });
      setSelectedJob(null);
      toast.success('Referral submitted successfully!');
    } catch {
      toast.error('Failed to submit referral. Please try again.');
    }
  };

  interface StatusColorMap {
    [key: string]: string;
  }

  const getStatusColor = (status: string): string => {
    const statusColors: StatusColorMap = {
      verified: 'bg-blue-100 text-blue-800',
      interviewed: 'bg-yellow-100 text-yellow-800',
      confirmed: 'bg-green-100 text-green-800',
    };
    return statusColors[status] || 'bg-gray-100 text-gray-800';
  };

  interface StatusIconProps {
    status: string;
  }

  const getStatusIcon = (status: string): React.JSX.Element => {
    switch (status) {
      case 'verified': return <CheckCircle className="h-4 w-4" />;
      case 'interviewed': return <Clock className="h-4 w-4" />;
      case 'confirmed': return <CheckCircle className="h-4 w-4" />;
      default: return <AlertCircle className="h-4 w-4" />;
    }
  };

  const sidebarItems = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'jobs', label: 'Jobs', icon: Briefcase },
    { id: 'status', label: 'Status', icon: FileText },
    { id: 'earnings', label: 'Referral Earnings', icon: DollarSign },
    { id: 'password', label: 'Change Password', icon: Key }
  ];

  return (
    <SidebarProvider>
      <div className="app-container">
        <Sidebar className="accent-bg">
          <SidebarHeader className="p-4">
            <h2>Employee Portal</h2>
            <p className="text-xl md:text-2xl font-semibold text-muted-foreground">{currentUser?.name}</p>
          </SidebarHeader>
          <SidebarContent>
            <SidebarMenu>
              {sidebarItems.map(item => (
                <SidebarMenuItem key={item.id}>
                  <SidebarMenuButton
                    onClick={() => setActiveView(item.id)}
                    isActive={activeView === item.id}
                  >
                    <item.icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarContent>
          <SidebarFooter className="p-4">
            <Button variant="outline" onClick={handleLogoutWrapper} className="w-full">
              <LogOut className="h-4 w-4 mr-2" />
              Logout
            </Button>
          </SidebarFooter>
        </Sidebar>

        <main className="dashboard-main">
          <header className="p-4 rounded-lg muted-text">
            <div className="flex items-center gap-4">
              <SidebarTrigger />
              <div className="page-title-badge">
                <div className="page-title-icon"><FileText className="h-5 w-5" /></div>
                <div className="page-title-text">
                  <div className="page-title-main">Employee Dashboard</div>
                  <div className="page-title-sub">Your referrals & earnings</div>
                </div>
                <div className={`page-title-chip muted`}>
                  <div className="chip-label">Welcome back</div>
                </div>
              </div>
              <div className="ml-auto flex items-center gap-4">
                <div className="greeting-badge">
                  <div className="greeting-avatar">{getInitials(currentUser?.name)}</div>
                  <div className="greeting-text">
                    <div className="greeting-line">Welcome, <span className="greeting-name">{currentUser?.name}</span></div>
                    <div className="greeting-sub">Have a productive day!</div>
                  </div>
                </div>
              </div>
            </div>
          </header>

          <div className="dashboard-grid cards-scroll">
            <div className="metric-widget">
              <div className="metric-value">{userReferrals.length}</div>
              <div className="metric-label">Your Referrals</div>
            </div>
            <div className="metric-widget">
              <div className="metric-value">{confirmedCount}</div>
              <div className="metric-label">Confirmed</div>
            </div>
            <div className="metric-widget">
              <div className="metric-value">₹{totalEarnings}</div>
              <div className="metric-label">Earnings</div>
            </div>

            <div className="metric-widget inspire col-span-3">
              Keep referring great candidates — help the team grow.
            </div>

            {/* Profile card */}
            {activeView === 'profile' && (
              <Card className="profile-card col-span-3">
                <CardHeader>
                  <CardTitle>Profile Information</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>Name</Label>
                      <p>{currentUser?.name}</p>
                    </div>
                    <div>
                      <Label>Role</Label>
                      <p>{currentUser?.role}</p>
                    </div>
                    <div>
                      <Label>Project</Label>
                      <p>{currentUser?.project}</p>
                    </div>
                    <div>
                      <Label>Place of Work</Label>
                      <p>{currentUser?.workplace}</p>
                    </div>
                    <div>
                      <Label>Designation</Label>
                      <p>{currentUser?.designation}</p>
                    </div>
                    <div>
                      <Label>Email</Label>
                      <p className="break-words">{currentUser?.email}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Jobs + Recent Activity area */}
            {(activeView === 'jobs' || activeView === 'status') && (
              <div className="col-span-3 grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle>{activeView === 'jobs' ? 'Jobs' : 'Recent Activity'}</CardTitle>
                    <CardDescription>{activeView === 'jobs' ? 'Available positions' : 'Latest referrals and status'}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {activeView === 'jobs' ? (
                      data.jobs.map((job: Job) => (
                        <div key={job.id} className="flex items-center justify-between p-2 rounded bg-card">
                          <div className="flex-1 min-w-0">
                            <div className="font-medium truncate">{job.title}</div>
                            <div className="text-sm text-muted-foreground truncate">{job.description}</div>
                          </div>
                          <div className="text-sm text-muted-foreground mr-4">₹{job.referralBonus ?? 0}</div>
                          <div>
                            <Button onClick={() => setSelectedJob(job)}>Refer</Button>
                          </div>
                        </div>
                      ))
                    ) : (
                      recentActivity.length > 0 ? recentActivity.map(r => (
                        <div key={r.id} className="flex items-center justify-between">
                          <div>
                            <div className="font-medium">{r.candidateName}</div>
                            <div className="text-sm text-muted-foreground">{r.currentCompany} — { (data.jobs as Job[]).find(j => j.id === r.jobId)?.title ?? 'Job' }</div>
                          </div>
                          <div className="text-sm">
                            <Badge className={getStatusColor(r.status)}>{r.status}</Badge>
                          </div>
                        </div>
                      )) : (
                        <p className="text-sm text-muted-foreground">No recent activity. Submit referrals to get started.</p>
                      )
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Popular Jobs</CardTitle>
                    <CardDescription>Quick apply / refer</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {recentJobs.length > 0 ? recentJobs.map(j => (
                      <div key={j.id} className="flex items-center justify-between p-2 rounded bg-white/5">
                        <div className="flex-1 min-w-0">
                          <div className="font-medium truncate">{j.title}</div>
                          <div className="text-sm text-muted-foreground truncate">₹{j.referralBonus ?? 0} bonus</div>
                        </div>
                        <div>
                          <Button size="sm" onClick={() => setSelectedJob(j)}>Refer</Button>
                        </div>
                      </div>
                    )) : (
                      <p className="text-sm text-muted-foreground">No jobs available right now.</p>
                    )}
                  </CardContent>
                </Card>
              </div>
            )}

            {/* Status / Earnings / Password */}
            {activeView === 'status' && (
              <div className="col-span-3 space-y-4">
                {userReferrals.map(referral => {
                  const job: Job | undefined = (data.jobs as Job[]).find((j: Job) => j.id === referral.jobId);
                  return (
                    <Card key={referral.id}>
                      <CardHeader>
                        <div className="flex items-center justify-between">
                          <CardTitle>{referral.candidateName}</CardTitle>
                          <Badge className={getStatusColor(referral.status)}>
                            {getStatusIcon(referral.status)}
                            <span className="ml-1 capitalize">{referral.status || 'Pending'}</span>
                          </Badge>
                        </div>
                        <CardDescription>{job?.title}</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-2">
                          <p><strong>Company:</strong> {referral.currentCompany}</p>
                          <p><strong>Email:</strong> {referral.candidateEmail}</p>
                          {referral.interviewDateTime && (
                            <p><strong>Interview:</strong> {new Date(referral.interviewDateTime).toLocaleString()}</p>
                          )}
                          <p><strong>Submitted:</strong> {
                            referral.submittedAt && new Date(referral.submittedAt).getFullYear() !== 1970
                              ? new Date(referral.submittedAt).toLocaleDateString()
                              : 'Not available'
                          }</p>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
                {userReferrals.length === 0 && (
                  <Card>
                    <CardContent className="text-center py-8">
                      <p className="text-muted-foreground">No referrals submitted yet.</p>
                    </CardContent>
                  </Card>
                )}
              </div>
            )}

            {activeView === 'earnings' && (
              <div className="col-span-3 space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Total Earnings</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl">${totalEarnings}</div>
                    <p className="text-muted-foreground">From {userEarnings.length} confirmed referrals</p>
                  </CardContent>
                </Card>

                <div className="space-y-4">
                  {userEarnings.map(earning => {
                    const referral: Referral | undefined = (data.referrals as Referral[]).find((r: Referral) => r.id === earning.referralId);
                    const job: Job | undefined = (data.jobs as Job[]).find((j: Job) => j.id === referral?.jobId);
                    return (
                      <Card key={earning.id}>
                        <CardContent className="flex items-center justify-between p-4">
                          <div>
                            <h4>{referral?.candidateName}</h4>
                            <p className="text-sm text-muted-foreground">{job?.title}</p>
                            <p className="text-xs text-muted-foreground">{new Date(earning.date).toLocaleDateString()}</p>
                          </div>
                          <div className="text-right">
                            <div className="text-lg">₹{earning.amount}</div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                  {userEarnings.length === 0 && (
                    <Card>
                      <CardContent className="text-center py-8">
                        <p className="text-muted-foreground">No earnings yet. Start referring candidates!</p>
                      </CardContent>
                    </Card>
                  )}
                </div>
              </div>
            )}

            {activeView === 'password' && (
              <Card className="col-span-3">
                <CardHeader>
                  <CardTitle>Change Password</CardTitle>
                  <CardDescription>Update your account password</CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handlePasswordChange} className="space-y-4">
                    <div>
                      <Label htmlFor="current">Current Password</Label>
                      <Input
                        id="current"
                        type="password"
                        value={passwordForm.current}
                        onChange={(e) => setPasswordForm({...passwordForm, current: e.target.value})}
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor="new">New Password</Label>
                      <Input
                        id="new"
                        type="password"
                        value={passwordForm.new}
                        onChange={(e) => setPasswordForm({...passwordForm, new: e.target.value})}
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor="confirm">Confirm New Password</Label>
                      <Input
                        id="confirm"
                        type="password"
                        value={passwordForm.confirm}
                        onChange={(e) => setPasswordForm({...passwordForm, confirm: e.target.value})}
                        required
                      />
                    </div>
                    <Button type="submit">Update Password</Button>
                  </form>
                </CardContent>
              </Card>
            )}

          </div>
        </main>

        {/* Force password change dialog for first login */}
        {/* Referral submit dialog - opens when a job is selected via "Refer" button */}
        <Dialog open={!!selectedJob} onOpenChange={(open) => { if (!open) setSelectedJob(null); }}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Refer Candidate</DialogTitle>
              <DialogDescription>
                Submit a referral for: {selectedJob ? selectedJob.title : ''}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleReferralSubmit} className="space-y-4">
              <div>
                <Label htmlFor="candidateName">Candidate Name</Label>
                <Input
                  id="candidateName"
                  value={referralForm.candidateName}
                  onChange={(e) => setReferralForm({ ...referralForm, candidateName: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="currentCompany">Current Company</Label>
                <Input
                  id="currentCompany"
                  value={referralForm.currentCompany}
                  onChange={(e) => setReferralForm({ ...referralForm, currentCompany: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="candidateEmail">Candidate Email</Label>
                <Input
                  id="candidateEmail"
                  type="email"
                  value={referralForm.candidateEmail}
                  onChange={(e) => setReferralForm({ ...referralForm, candidateEmail: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="resume">Resume (PDF)</Label>
                <Input
                  id="resume"
                  type="file"
                  accept="application/pdf"
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setReferralForm({ ...referralForm, resume: e.target.files && e.target.files[0] ? e.target.files[0] : null })}
                  required
                />
              </div>
              <div className="flex gap-2">
                <Button type="submit">Submit Referral</Button>
                <Button type="button" variant="outline" onClick={() => setSelectedJob(null)}>Cancel</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
        <Dialog open={isPasswordDialogOpen} onOpenChange={setIsPasswordDialogOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Change Password</DialogTitle>
              <DialogDescription>
                You must change your password before continuing.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handlePasswordChange} className="space-y-4">
              <div>
                <Label htmlFor="currentPassword">Current Password</Label>
                <Input
                  id="currentPassword"
                  type="password"
                  value={passwordForm.current}
                  onChange={(e) => setPasswordForm({...passwordForm, current: e.target.value})}
                  required
                />
              </div>
              <div>
                <Label htmlFor="newPassword">New Password</Label>
                <Input
                  id="newPassword"
                  type="password"
                  value={passwordForm.new}
                  onChange={(e) => setPasswordForm({...passwordForm, new: e.target.value})}
                  required
                />
              </div>
              <div>
                <Label htmlFor="confirmPassword">Confirm New Password</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  value={passwordForm.confirm}
                  onChange={(e) => setPasswordForm({...passwordForm, confirm: e.target.value})}
                  required
                />
              </div>
              <Button type="submit" className="w-full">
                Update Password
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </SidebarProvider>
  );
}