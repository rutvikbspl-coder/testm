import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, Image, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { z } from 'zod';
import { roamverlyApi } from '../../src/services/api';
import { pickAndUploadImage } from '../../src/utils/cloudinary';
import {
  AppHeader,
  Badge,
  Button,
  Card,
  DemoBanner,
  Divider,
  InputField,
  ScreenWrapper,
  StatusBanner,
} from '../../src/components/UI';
import { useAppState } from '../../src/store/AppStateContext';
import { BrandColors, Radii, SemanticColors, Spacing, Typography } from '../../src/theme/tokens';

const emailSchema = z.string().email('Enter a valid email address');
type IdDocType = 'Aadhaar' | 'Passport' | 'Driving License';

export default function AuthLoginAndSignupScreen() {
  const { tab, redirect } = useLocalSearchParams<{ tab?: string; redirect?: string }>();
  const {
    appMode,
    setAppMode,
    requestOtpLive,
    verifyOtpLive,
    loginAdminLive,
    syncLiveData,
    loginAsDemoRole,
    loginWithEmailOtp,
    showToast,
  } = useAppState();

  const [authTab, setAuthTab] = useState<'signin' | 'signup'>(
    tab === 'signup' ? 'signup' : 'signin'
  );

  // Sign In states
  const [signInMethod, setSignInMethod] = useState<'otp' | 'admin'>('otp');
  const [email, setEmail] = useState('guest.demo@roamverly.example');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [secondsLeft, setSecondsLeft] = useState(45);
  const [simulateExpired, setSimulateExpired] = useState(false);
  const [adminEmail, setAdminEmail] = useState('admin.readonly@roamverly.example');
  const [adminPassword, setAdminPassword] = useState('RoamverlyAdminReadOnly!2026');

  // Sign Up & KYC states
  const [signupRole, setSignupRole] = useState<'guest' | 'host'>('guest');
  const [fullName, setFullName] = useState('Riya Deshpande');
  const [signupEmail, setSignupEmail] = useState('riya.deshpande@example.com');
  const [phone, setPhone] = useState('+91 98450 22334');
  const [city, setCity] = useState('Bengaluru');
  const [signupOtp, setSignupOtp] = useState('123456');
  const [avatarUrl, setAvatarUrl] = useState<string>('');
  const [idDocUrl, setIdDocUrl] = useState<string>('');
  const [propertyDocUrl, setPropertyDocUrl] = useState<string>('');
  const [uploadingField, setUploadingField] = useState<string | null>(null);

  // KYC Verification fields
  const [idType, setIdType] = useState<IdDocType>('Aadhaar');
  const [idNumber, setIdNumber] = useState('5482-9104-7732');
  const [idDocUploaded, setIdDocUploaded] = useState(true);
  const [selfieChecked, setSelfieChecked] = useState(true);

  // Host Extra Verification & Bank fields
  const [businessName, setBusinessName] = useState('Deshpande Serviced Homes');
  const [propertyAddress, setPropertyAddress] = useState('12th Main, Indiranagar, Bengaluru');
  const [panNumber, setPanNumber] = useState('ABCDE1234F');
  const [propertyDocUploaded, setPropertyDocUploaded] = useState(true);
  const [gstin, setGstin] = useState('');
  const [bankName, setBankName] = useState('HDFC Bank');
  const [accountNumber, setAccountNumber] = useState('50100482910421');
  const [ifscCode, setIfscCode] = useState('HDFC0001234');

  const [error, setError] = useState<string | undefined>();
  const [resendNotice, setResendNotice] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (tab === 'signup' || tab === 'signin') setAuthTab(tab);
  }, [tab]);

  useEffect(() => {
    if (step !== 'otp' || secondsLeft <= 0) return;
    const timer = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, [step, secondsLeft]);

  const handleSendOtp = async () => {
    const parsed = emailSchema.safeParse(email.trim());
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Invalid email');
      return;
    }
    setError(undefined);
    setResendNotice(undefined);
    if (appMode === 'live') {
      setLoading(true);
      try {
        const res = await requestOtpLive(email.trim());
        if (!res.accountExists) {
          setSignupEmail(email.trim());
          setAuthTab('signup');
          setError(
            `No account found for ${email.trim()}. Please create your account first.`
          );
          showToast(
            'Register First',
            'No existing account for this email — switched to Create Account.',
            'warning'
          );
          return;
        }
        setStep('otp');
        setSecondsLeft(45);
        setOtp(res.devOtpHint || '123456');
        showToast(
          'Live DB OTP Issued',
          `Code ${res.devOtpHint || '123456'} ready for ${email.trim()} via MongoDB backend.`,
          'info'
        );
      } catch {
        setError('Could not reach Bistro & Bed API. Switch to Demo Mode or start backend.');
      } finally {
        setLoading(false);
      }
      return;
    }
    setStep('otp');
    setSecondsLeft(45);
    setSimulateExpired(false);
    setOtp('123456');
    showToast('OTP Sent (Demo)', `6-digit code 123456 sent to ${email.trim()}.`, 'info');
  };

  const handleVerifyOtp = async () => {
    if (simulateExpired) {
      setError('This OTP has expired (demo simulation). Tap Resend OTP to continue.');
      return;
    }
    if (otp.trim().length !== 6) {
      setError('Enter the 6-digit code sent to your email.');
      return;
    }
    setError(undefined);
    if (appMode === 'live') {
      setLoading(true);
      try {
        const nextRole = await verifyOtpLive(email.trim(), otp.trim());
        if (redirect && redirect.startsWith('/')) router.replace(redirect as never);
        else if (nextRole === 'host') router.replace('/(host)/dashboard');
        else if (nextRole === 'admin') router.replace('/(admin)/payments');
        else router.replace('/(guest)/explore');
      } catch {
        setError('OTP invalid or expired on server.');
      } finally {
        setLoading(false);
      }
      return;
    }
    router.push({
      pathname: '/(auth)/profile-setup',
      params: { email: email.trim() },
    });
  };

  const handleAdminSignIn = async () => {
    if (!adminEmail.trim() || !adminPassword.trim()) {
      setError('Enter admin email and password.');
      return;
    }
    setError(undefined);
    if (appMode === 'live') {
      setLoading(true);
      try {
        await loginAdminLive(adminEmail.trim(), adminPassword);
        router.replace('/(admin)/payments');
      } catch {
        setError('Invalid admin credentials or API unreachable.');
      } finally {
        setLoading(false);
      }
      return;
    }
    loginAsDemoRole('admin');
    router.replace('/(admin)/payments');
  };

  const handleCloudinaryPick = async (
    target: 'avatar' | 'kyc' | 'property',
    folder: string
  ) => {
    setUploadingField(target);
    try {
      const uploaded = await pickAndUploadImage({
        folder,
        aspect: target === 'avatar' ? [1, 1] : undefined,
        appMode,
      });
      if (!uploaded) return;
      if (target === 'avatar') setAvatarUrl(uploaded.url);
      if (target === 'kyc') {
        setIdDocUrl(uploaded.url);
        setIdDocUploaded(true);
      }
      if (target === 'property') {
        setPropertyDocUrl(uploaded.url);
        setPropertyDocUploaded(true);
      }
      showToast(
        'Image Uploaded',
        `${uploaded.fileName} uploaded (${uploaded.provider === 'cloudinary' ? 'Cloudinary CDN' : 'Cloudinary Test Mode'}).`,
        'success'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload image.');
    } finally {
      setUploadingField(null);
    }
  };

  const handleCompleteSignup = async () => {
    const parsedEmail = emailSchema.safeParse(signupEmail.trim());
    if (!fullName.trim()) {
      setError('Full Name is required.');
      return;
    }
    if (!parsedEmail.success) {
      setError('Enter a valid email address.');
      return;
    }
    if (signupOtp.trim().length !== 6) {
      setError('Enter the 6-digit email verification code (Demo: 123456).');
      return;
    }
    if (!phone.trim() || phone.trim().length < 8) {
      setError('Valid mobile number is required.');
      return;
    }
    const cleanIdDigits = idNumber.replace(/[^a-zA-Z0-9]/g, '');
    if (idType === 'Aadhaar' && cleanIdDigits.length < 12) {
      setError('Enter a valid 12-digit Aadhaar number (e.g. 5482-9104-7732).');
      return;
    }
    if (cleanIdDigits.length < 6) {
      setError(`Enter a valid ${idType} document number.`);
      return;
    }
    if (!idDocUploaded) {
      setError(`Please upload ${idType} front & back document for verification.`);
      return;
    }
    if (!selfieChecked) {
      setError('Please complete the live selfie KYC check.');
      return;
    }

    if (signupRole === 'host') {
      if (!businessName.trim() || !propertyAddress.trim()) {
        setError('Owner Residence Name and Property Address are required.');
        return;
      }
      if (!/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(panNumber.trim().toUpperCase())) {
        setError('Enter a valid 10-character PAN Card (e.g. ABCDE1234F).');
        return;
      }
      if (!propertyDocUploaded) {
        setError('Please upload Property Ownership / Rental NOC / Utility Bill.');
        return;
      }
      if (!bankName.trim() || accountNumber.trim().length < 6 || ifscCode.trim().length < 8) {
        setError('Enter valid Bank Name, Account Number, and IFSC Code for payouts.');
        return;
      }
    }

    setError(undefined);
    const last4 = cleanIdDigits.slice(-4);
    const maskedId = `XXXX-XXXX-${last4}`;

    const kycInfo = {
      idType,
      idNumberMasked: maskedId,
      documentFileName: `${idType.replace(' ', '_')}_Front_Back.pdf`,
      documentUrl: idDocUrl || undefined,
      selfieVerified: selfieChecked,
      status: 'verified' as const,
      verifiedAt: new Date().toISOString(),
    };

    if (appMode === 'live') {
      setLoading(true);
      try {
        const otpRes = await requestOtpLive(signupEmail.trim());
        const codeToVerify = signupOtp.trim() || otpRes.devOtpHint || '123456';
        await verifyOtpLive(signupEmail.trim(), codeToVerify, {
          name: fullName.trim(),
          city: city.trim(),
          phone: phone.trim(),
          avatarUrl: avatarUrl || undefined,
          kycVerification: kycInfo,
        });

        if (signupRole === 'host') {
          await roamverlyApi.hostOnboarding({
            businessName: businessName.trim(),
            address: propertyAddress.trim(),
            contactPhone: phone.trim(),
            bio: `${businessName.trim()} — verified Bistro & Bed Owner.`,
            routeAccountId: `acc_route_live_${accountNumber.trim().slice(-4) || '1044'}`,
            payoutBankLabel: `${bankName.trim()} •••• ${accountNumber.trim().slice(-4)} (IFSC ${ifscCode.trim().toUpperCase()})`,
          });
          await syncLiveData('host');
          router.replace('/(host)/dashboard');
        } else if (redirect && redirect.startsWith('/')) {
          router.replace(redirect as never);
        } else {
          router.replace('/(guest)/explore');
        }
        return;
      } catch {
        setError('Live API sign-up failed. Make sure backend & MongoDB are running, or switch to Demo Mode.');
      } finally {
        setLoading(false);
      }
      return;
    }

    loginWithEmailOtp(
      signupEmail.trim(),
      fullName.trim(),
      city.trim(),
      signupRole === 'host'
        ? {
            businessName: businessName.trim(),
            address: propertyAddress.trim(),
            payoutBankLabel: `${bankName.trim()} •••• ${accountNumber.trim().slice(-4)} (IFSC ${ifscCode.trim().toUpperCase()})`,
            panNumber: panNumber.trim().toUpperCase(),
            aadhaarLast4: last4,
            propertyDocName: propertyDocUrl ? 'Property_Doc_Cloudinary.jpg' : 'Property_Ownership_NOC.pdf',
            gstin: gstin.trim() || undefined,
            ifscCode: ifscCode.trim().toUpperCase(),
            accountNumberMasked: `•••• ${accountNumber.trim().slice(-4)}`,
          }
        : undefined,
      {
        phone: phone.trim(),
        avatarUrl: avatarUrl || undefined,
        kycVerification: kycInfo,
      }
    );

    if (signupRole === 'host') {
      router.replace('/(host)/dashboard');
    } else {
      router.replace('/(guest)/explore');
    }
  };

  return (
    <ScreenWrapper padded={false} keyboardAvoid>
      <DemoBanner
        roleLabel={appMode === 'demo' ? 'AUTH & KYC DEMO' : 'LIVE API • MONGODB ATLAS'}
        note={appMode === 'live' ? 'Connected to backend API & MongoDB' : 'Simulated demo auth mode'}
        onSwitchRole={() => setAppMode(appMode === 'live' ? 'demo' : 'live')}
      />
      <AppHeader
        title="Bistro & Bed Account"
        subtitle="Sign in or create a KYC-verified Guest / Owner account"
        onBack={() => (authTab === 'signin' && step === 'otp' ? setStep('email') : router.back())}
        rightAction={
          <TouchableOpacity
            onPress={() => setAppMode(appMode === 'live' ? 'demo' : 'live')}
            style={styles.modeBadgeBtn}
          >
            <Text style={styles.modeBadgeText}>
              {appMode === 'live' ? '● Live DB' : 'Demo Mode'}
            </Text>
          </TouchableOpacity>
        }
      />

      <View style={styles.contentWrap}>

      <View style={styles.tabBar}>
        <TouchableOpacity
          onPress={() => {
            setAuthTab('signin');
            setError(undefined);
          }}
          style={[styles.mainTab, authTab === 'signin' && styles.mainTabActive]}
        >
          <Text style={[styles.mainTabText, authTab === 'signin' && styles.mainTabTextActive]}>
            Sign In
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => {
            setAuthTab('signup');
            setError(undefined);
          }}
          style={[styles.mainTab, authTab === 'signup' && styles.mainTabActive]}
        >
          <Text style={[styles.mainTabText, authTab === 'signup' && styles.mainTabTextActive]}>
            Sign Up & Verify KYC
          </Text>
        </TouchableOpacity>
      </View>

      {resendNotice ? (
        <View style={{ marginBottom: Spacing.md }}>
          <StatusBanner
            tone="info"
            message={resendNotice}
            onDismiss={() => setResendNotice(undefined)}
          />
        </View>
      ) : null}

      {authTab === 'signin' ? (
        <View style={styles.body}>
          <View style={styles.subTabs}>
            <TouchableOpacity
              onPress={() => {
                setSignInMethod('otp');
                setError(undefined);
              }}
              style={[styles.subPill, signInMethod === 'otp' && styles.subPillActive]}
            >
              <Text style={[styles.subPillText, signInMethod === 'otp' && styles.subPillTextActive]}>
                Guest / Owner (Email OTP)
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                setSignInMethod('admin');
                setError(undefined);
              }}
              style={[styles.subPill, signInMethod === 'admin' && styles.subPillActive]}
            >
              <Text
                style={[styles.subPillText, signInMethod === 'admin' && styles.subPillTextActive]}
              >
                Admin Viewer Login
              </Text>
            </TouchableOpacity>
          </View>

          {signInMethod === 'otp' ? (
            <Card>
              {step === 'email' ? (
                <>
                  <Text style={styles.title}>Welcome back</Text>
                  <Text style={styles.sub}>
                    Sign in with a 6-digit verification code via Email (Demo OTP: 123456).
                  </Text>
                  <InputField
                    label="Email Address"
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    placeholder="you@example.com"
                    error={error}
                  />
                  {appMode === 'live' ? (
                    <View style={styles.quickDbRow}>
                      <Text style={styles.quickDbLabel}>Seeded MongoDB Users:</Text>
                      <View style={styles.subTabs}>
                        <TouchableOpacity
                          onPress={() => setEmail('guest.demo@roamverly.example')}
                          style={styles.quickDbPill}
                        >
                          <Text style={styles.quickDbText}>DB Guest</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => setEmail('host.demo@roamverly.example')}
                          style={styles.quickDbPill}
                        >
                          <Text style={styles.quickDbText}>DB Owner</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : null}
                  <Button
                    title="Send 6-Digit Email OTP"
                    variant="gold"
                    loading={loading}
                    onPress={handleSendOtp}
                  />
                  {appMode === 'live' && error ? (
                    <Button
                      title="Switch to Demo Mode & Continue"
                      variant="outline"
                      size="sm"
                      onPress={() => {
                        setAppMode('demo');
                        setError(undefined);
                        setStep('otp');
                        setSecondsLeft(45);
                        setOtp('123456');
                      }}
                      style={{ marginTop: Spacing.md }}
                    />
                  ) : null}
                </>
              ) : (
                <>
                  <Text style={styles.title}>Verify your email</Text>
                  <Text style={styles.sub}>
                    Code sent to <Text style={styles.bold}>{email}</Text>.{' '}
                    {appMode === 'demo' ? (
                      <>
                        Demo OTP: <Text style={styles.bold}>123456</Text>
                      </>
                    ) : null}
                  </Text>
                  <InputField
                    label="6-Digit OTP"
                    value={otp}
                    onChangeText={setOtp}
                    keyboardType="number-pad"
                    maxLength={6}
                    placeholder="123456"
                    error={error}
                  />

                  <View style={styles.otpMetaRow}>
                    <Text style={styles.timerText}>
                      {secondsLeft > 0 ? `Resend in ${secondsLeft}s` : 'Code ready to resend'}
                    </Text>
                    <TouchableOpacity
                      disabled={secondsLeft > 0 && !simulateExpired}
                      onPress={() => {
                        setSimulateExpired(false);
                        setSecondsLeft(45);
                        setError(undefined);
                        setOtp('123456');
                        setResendNotice('Fresh 6-digit OTP issued (Demo code: 123456).');
                      }}
                    >
                      <Text
                        style={[
                          styles.resendText,
                          secondsLeft > 0 && !simulateExpired && { opacity: 0.45 },
                        ]}
                      >
                        Resend OTP
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <Button
                    title="Verify & Continue"
                    variant="gold"
                    loading={loading}
                    onPress={handleVerifyOtp}
                  />

                  <TouchableOpacity
                    onPress={() => {
                      setSimulateExpired((v) => !v);
                      setError(undefined);
                    }}
                    style={styles.demoToggle}
                  >
                    <Text style={styles.demoToggleText}>
                      {simulateExpired
                        ? '✓ Simulating Expired OTP (tap to reset)'
                        : 'Demo Test: Simulate Expired OTP'}
                    </Text>
                  </TouchableOpacity>
                </>
              )}
            </Card>
          ) : (
            <Card>
              <Badge
                label="READ-ONLY ADMIN FINANCE VIEWER"
                bg={SemanticColors.surfaceMuted}
                fg={BrandColors.deepNavy}
              />
              <Text style={[styles.title, { marginTop: 10 }]}>Admin Escrow Viewer</Text>
              <Text style={styles.sub}>
                Monitor captured collections, Admin Escrow holds, commission & 8h Owner settlements.
              </Text>
              <InputField
                label="Admin Email"
                value={adminEmail}
                onChangeText={setAdminEmail}
                autoCapitalize="none"
              />
              <InputField
                label="Password"
                value={adminPassword}
                onChangeText={setAdminPassword}
                secureTextEntry
                error={error}
              />
              <Button
                title="Sign In as Read-Only Admin"
                variant="primary"
                loading={loading}
                onPress={handleAdminSignIn}
              />
            </Card>
          )}
        </View>
      ) : (
        <View style={styles.body}>
          <Card style={styles.rolePickCard}>
            <Text style={styles.sectionHeading}>1. Select Account Type</Text>
            <View style={styles.subTabs}>
              <TouchableOpacity
                onPress={() => {
                  setSignupRole('guest');
                  setError(undefined);
                }}
                style={[styles.roleOption, signupRole === 'guest' && styles.roleOptionActive]}
              >
                <Ionicons
                  name="compass-outline"
                  size={18}
                  color={signupRole === 'guest' ? BrandColors.warmGold : BrandColors.deepNavy}
                />
                <Text
                  style={[
                    styles.roleOptionText,
                    signupRole === 'guest' && styles.roleOptionTextActive,
                  ]}
                >
                  Guest (Book Stays)
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  setSignupRole('host');
                  setError(undefined);
                }}
                style={[styles.roleOption, signupRole === 'host' && styles.roleOptionActive]}
              >
                <Ionicons
                  name="key-outline"
                  size={18}
                  color={signupRole === 'host' ? BrandColors.warmGold : BrandColors.deepNavy}
                />
                <Text
                  style={[
                    styles.roleOptionText,
                    signupRole === 'host' && styles.roleOptionTextActive,
                  ]}
                >
                  Owner (List & Earn)
                </Text>
              </TouchableOpacity>
            </View>
          </Card>

          <Card>
            <Text style={styles.sectionHeading}>2. Personal Details, Profile Photo & OTP</Text>
            <View style={styles.avatarUploadRow}>
              {avatarUrl ? (
                <Image source={{ uri: avatarUrl }} style={styles.avatarPreview} />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  <Ionicons name="person-outline" size={22} color={BrandColors.deepNavy} />
                </View>
              )}
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.avatarUploadTitle}>Profile Picture (Cloudinary)</Text>
                <Button
                  title={
                    uploadingField === 'avatar'
                      ? 'Uploading...'
                      : avatarUrl
                      ? 'Change Profile Photo'
                      : 'Upload Profile Photo'
                  }
                  size="sm"
                  variant="outline"
                  icon="cloud-upload-outline"
                  loading={uploadingField === 'avatar'}
                  onPress={() => handleCloudinaryPick('avatar', 'roamverly/avatars')}
                />
              </View>
            </View>
            <InputField label="Full Name (as per ID)" value={fullName} onChangeText={setFullName} />
            <InputField
              label="Email Address"
              value={signupEmail}
              onChangeText={setSignupEmail}
              autoCapitalize="none"
              keyboardType="email-address"
            />
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <InputField label="Mobile (+91)" value={phone} onChangeText={setPhone} />
              </View>
              <View style={{ flex: 1 }}>
                <InputField label="City" value={city} onChangeText={setCity} />
              </View>
            </View>
            <InputField
              label="Email Verification OTP (Demo: 123456)"
              value={signupOtp}
              onChangeText={setSignupOtp}
              keyboardType="number-pad"
              maxLength={6}
            />
          </Card>

          <Card>
            <Text style={styles.sectionHeading}>
              3. Identity Verification (KYC Documents Required)
            </Text>
            <Text style={styles.helper}>
              Required for Guest check-in safety & Owner compliance:
            </Text>
            <View style={styles.subTabs}>
              {(['Aadhaar', 'Passport', 'Driving License'] as IdDocType[]).map((t) => (
                <TouchableOpacity
                  key={t}
                  onPress={() => setIdType(t)}
                  style={[styles.subPill, idType === t && styles.subPillActive]}
                >
                  <Text style={[styles.subPillText, idType === t && styles.subPillTextActive]}>
                    {t}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <InputField
              label={`${idType} Number`}
              placeholder={idType === 'Aadhaar' ? '12-digit Aadhaar (e.g. 5482-9104-7732)' : 'Document ID'}
              value={idNumber}
              onChangeText={setIdNumber}
            />

            <View style={styles.docCheckRow}>
              <TouchableOpacity
                onPress={() => handleCloudinaryPick('kyc', 'roamverly/kyc')}
                style={[styles.docBtn, idDocUploaded && styles.docBtnDone]}
              >
                <Ionicons
                  name={idDocUploaded ? 'checkmark-circle' : 'cloud-upload-outline'}
                  size={16}
                  color={idDocUploaded ? SemanticColors.success : BrandColors.deepNavy}
                />
                <Text style={styles.docBtnText}>
                  {uploadingField === 'kyc'
                    ? 'Uploading KYC document...'
                    : idDocUrl
                    ? `${idType} Photo Uploaded to Cloudinary ✓`
                    : idDocUploaded
                    ? `${idType} Front & Back Ready (Tap to Upload Photo)`
                    : `Upload ${idType} Front & Back (Cloudinary)`}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setSelfieChecked((v) => !v)}
                style={[styles.docBtn, selfieChecked && styles.docBtnDone]}
              >
                <Ionicons
                  name={selfieChecked ? 'checkmark-circle' : 'camera-outline'}
                  size={16}
                  color={selfieChecked ? SemanticColors.success : BrandColors.deepNavy}
                />
                <Text style={styles.docBtnText}>
                  {selfieChecked ? 'Live Selfie Verified ✓' : 'Complete Selfie Check'}
                </Text>
              </TouchableOpacity>
            </View>
          </Card>

          {signupRole === 'host' ? (
            <Card style={styles.hostKycCard}>
              <Text style={styles.sectionHeading}>
                4. Owner Property KYC & Bank Payout Setup
              </Text>
              <Text style={styles.helper}>
                Needed to verify your listing & release payouts after Checkout + 8h:
              </Text>
              <InputField
                label="Business / Residence Name"
                value={businessName}
                onChangeText={setBusinessName}
              />
              <InputField
                label="Property Full Address"
                value={propertyAddress}
                onChangeText={setPropertyAddress}
              />
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <InputField
                    label="PAN Card (10-char)"
                    value={panNumber}
                    onChangeText={setPanNumber}
                    autoCapitalize="characters"
                    maxLength={10}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <InputField
                    label="GSTIN (Optional)"
                    value={gstin}
                    onChangeText={setGstin}
                    autoCapitalize="characters"
                    placeholder="29ABCDE1234F1Z5"
                  />
                </View>
              </View>
              <TouchableOpacity
                onPress={() => handleCloudinaryPick('property', 'roamverly/host-docs')}
                style={[styles.docBtn, propertyDocUploaded && styles.docBtnDone, { marginBottom: 12 }]}
              >
                <Ionicons
                  name={propertyDocUploaded ? 'checkmark-circle' : 'document-attach-outline'}
                  size={16}
                  color={propertyDocUploaded ? SemanticColors.success : BrandColors.deepNavy}
                />
                <Text style={styles.docBtnText}>
                  {uploadingField === 'property'
                    ? 'Uploading property doc...'
                    : propertyDocUrl
                    ? 'Property Ownership Photo Uploaded (Cloudinary) ✓'
                    : propertyDocUploaded
                    ? 'Property NOC Ready (Tap to Upload Photo)'
                    : 'Upload Ownership Deed / NOC (Cloudinary)'}
                </Text>
              </TouchableOpacity>
              <Divider />
              <InputField label="Payout Bank Name" value={bankName} onChangeText={setBankName} />
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <InputField
                    label="Bank Account Number"
                    value={accountNumber}
                    onChangeText={setAccountNumber}
                    keyboardType="number-pad"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <InputField
                    label="IFSC Code"
                    value={ifscCode}
                    onChangeText={setIfscCode}
                    autoCapitalize="characters"
                  />
                </View>
              </View>
            </Card>
          ) : null}

          {error ? <StatusBanner tone="danger" message={error} onDismiss={() => setError(undefined)} /> : null}

          <TouchableOpacity onPress={() => router.push('/(auth)/legal')} style={{ paddingVertical: 4 }}>
            <Text style={[styles.helper, { color: BrandColors.warmGoldDark, textAlign: 'center', fontWeight: '700' }]}>
              By creating an account, you agree to Bistro &amp; Bed Privacy Policy &amp; Terms
            </Text>
          </TouchableOpacity>

          <Button
            title={
              signupRole === 'host'
                ? 'Verify KYC & Open Owner Workspace'
                : 'Verify KYC & Start Exploring'
            }
            variant="gold"
            size="lg"
            loading={loading}
            onPress={handleCompleteSignup}
          />
        </View>
      )}
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  contentWrap: { padding: Spacing.lg },
  modeBadgeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    backgroundColor: BrandColors.warmGoldSoft,
    borderWidth: 1,
    borderColor: BrandColors.warmGold,
  },
  modeBadgeText: { fontSize: 11, fontWeight: '700', color: BrandColors.deepNavy },
  quickDbRow: { marginBottom: Spacing.md, gap: 6 },
  quickDbLabel: { fontSize: 11, fontWeight: '700', color: SemanticColors.textSecondary },
  quickDbPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    backgroundColor: BrandColors.warmGoldSoft,
    borderWidth: 1,
    borderColor: BrandColors.warmGold,
  },
  quickDbText: { fontSize: 11, fontWeight: '700', color: BrandColors.deepNavy },
  avatarUploadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: Spacing.md,
    padding: 10,
    borderRadius: Radii.md,
    backgroundColor: SemanticColors.background,
    borderWidth: 1,
    borderColor: SemanticColors.border,
  },
  avatarPreview: { width: 54, height: 54, borderRadius: 27 },
  avatarPlaceholder: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: BrandColors.warmGoldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarUploadTitle: { fontSize: 12, fontWeight: '700', color: BrandColors.deepNavy },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: SemanticColors.surfaceMuted,
    borderRadius: Radii.lg,
    padding: 4,
    marginTop: Spacing.md,
    marginBottom: Spacing.md,
  },
  mainTab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: Radii.md,
    alignItems: 'center',
  },
  mainTabActive: {
    backgroundColor: BrandColors.deepNavy,
  },
  mainTabText: { ...Typography.bodySemi, color: SemanticColors.textSecondary },
  mainTabTextActive: { color: BrandColors.warmGold },
  body: { gap: 14 },
  subTabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  subPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    backgroundColor: BrandColors.white,
  },
  subPillActive: { backgroundColor: BrandColors.deepNavy, borderColor: BrandColors.deepNavy },
  subPillText: { fontSize: 12, fontWeight: '700', color: BrandColors.deepNavy },
  subPillTextActive: { color: BrandColors.white },
  title: { ...Typography.h1, color: BrandColors.deepNavy, marginBottom: 6 },
  sub: { ...Typography.body, color: SemanticColors.textSecondary, marginBottom: Spacing.lg },
  bold: { fontWeight: '700', color: BrandColors.deepNavy },
  otpMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Spacing.lg,
  },
  timerText: { ...Typography.caption, color: SemanticColors.textMuted },
  resendText: { ...Typography.caption, color: BrandColors.warmGoldDark, fontWeight: '700' },
  demoToggle: {
    marginTop: Spacing.md,
    padding: Spacing.sm,
    borderRadius: Radii.sm,
    backgroundColor: SemanticColors.background,
    alignItems: 'center',
  },
  demoToggleText: { ...Typography.caption, color: BrandColors.deepNavy, fontWeight: '600' },
  rolePickCard: { gap: 8 },
  sectionHeading: { ...Typography.h3, color: BrandColors.deepNavy, marginBottom: 6 },
  helper: { ...Typography.caption, color: SemanticColors.textSecondary, marginBottom: 8 },
  roleOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    backgroundColor: BrandColors.white,
  },
  roleOptionActive: {
    backgroundColor: BrandColors.deepNavy,
    borderColor: BrandColors.deepNavy,
  },
  roleOptionText: { fontSize: 12, fontWeight: '700', color: BrandColors.deepNavy },
  roleOptionTextActive: { color: BrandColors.white },
  row: { flexDirection: 'row', gap: 10 },
  docCheckRow: { gap: 8 },
  docBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 11,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: SemanticColors.borderStrong,
    backgroundColor: SemanticColors.background,
  },
  docBtnDone: {
    borderColor: SemanticColors.success,
    backgroundColor: SemanticColors.successSoft,
  },
  docBtnText: { fontSize: 12, fontWeight: '700', color: BrandColors.deepNavy, flex: 1 },
  hostKycCard: { borderColor: BrandColors.warmGold, backgroundColor: '#FFFDF8' },
});
