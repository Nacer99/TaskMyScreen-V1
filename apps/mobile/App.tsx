
import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  ClerkProvider,
  ClerkLoaded,
  useAuth,
  useClerk,
  useUser,
  useSSO,
} from '@clerk/expo';

import { useSignIn, useSignUp } from '@clerk/expo/legacy';
import { tokenCache } from '@clerk/expo/token-cache';
import { StatusBar } from 'expo-status-bar';

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;

function AuthenticatedApp() {
  const { isLoaded: authLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  const { signOut } = useClerk();

  const {
    isLoaded: signInLoaded,
    signIn,
    setActive: setSignInActive,
  } = useSignIn();

  const {
    isLoaded: signUpLoaded,
    signUp,
    setActive: setSignUpActive,
  } = useSignUp();

  const { startSSOFlow } = useSSO();

  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');

  const [needsVerification, setNeedsVerification] = useState(false);
  const [needsSecondFactor, setNeedsSecondFactor] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const ready =
    authLoaded &&
    signInLoaded &&
    signUpLoaded &&
    !!signIn &&
    !!signUp;

  async function handleEmailAuth() {
    if (!ready || loading) return;

    setError('');
    setLoading(true);

    try {
      if (mode === 'sign-in') {
        const result = await signIn.create({
          identifier: email.trim(),
          password,
        });

        if (result.status === 'complete' && result.createdSessionId) {
          await setSignInActive({
            session: result.createdSessionId,
          });

        } else if (
          result.status === 'needs_second_factor' ||
          result.status === 'needs_client_trust'
        ) {
          // Device Trust peut renvoyer needs_client_trust.
          // Le MFA classique peut renvoyer needs_second_factor.
          // Les deux utilisent ici le même parcours Legacy.

          const emailCodeFactor =
            result.supportedSecondFactors?.find(
              (factor) => factor.strategy === 'email_code'
            );

          if (emailCodeFactor) {
            await signIn.prepareSecondFactor({
              strategy: 'email_code',
              emailAddressId: emailCodeFactor.emailAddressId,
            });

            setCode('');
            setNeedsSecondFactor(true);
          } else {
            const strategies =
              result.supportedSecondFactors
                ?.map((factor) => factor.strategy)
                .join(', ') || 'aucune stratégie disponible';

            setError(
              `Clerk demande une vérification supplémentaire. ` +
              `Méthodes disponibles : ${strategies}.`
            );
          }
        } else {
          setError(
            `Connexion non terminée. Statut Clerk : ${result.status}.`
          );
        }
      } else {
        const result = await signUp.create({
          emailAddress: email.trim(),
          password,
        });

        if (result.status === 'complete' && result.createdSessionId) {
          await setSignUpActive({
            session: result.createdSessionId,
          });
        } else if (result.unverifiedFields?.includes('email_address')) {
          await signUp.prepareEmailAddressVerification({
            strategy: 'email_code',
          });

          setNeedsVerification(true);
        } else {
          setError(
            `Inscription non terminée. Statut Clerk : ${result.status}.`
          );
        }
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Une erreur est survenue.'
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifySecondFactor() {
    if (!ready || loading || !code.trim()) return;

    setError('');
    setLoading(true);

    try {
      const result = await signIn.attemptSecondFactor({
        strategy: 'email_code',
        code: code.trim(),
      });

      if (result.status === 'complete' && result.createdSessionId) {
        await setSignInActive({
          session: result.createdSessionId,
        });

        setNeedsSecondFactor(false);
        setCode('');
      } else {
        setError(
          `Vérification non terminée. Statut Clerk : ${result.status}.`
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Code de sécurité invalide.'
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyEmail() {
    if (!ready || loading) return;

    setError('');
    setLoading(true);

    try {
      const result = await signUp.attemptEmailAddressVerification({
        code: code.trim(),
      });

      if (result.status === 'complete' && result.createdSessionId) {
        await setSignUpActive({
          session: result.createdSessionId,
        });
      } else {
        setError(
          `Vérification incomplète. Statut Clerk : ${result.status}.`
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Code de vérification invalide.'
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleSignIn() {
    if (loading) return;

    setError('');
    setLoading(true);

    try {
      const result = await startSSOFlow({
        strategy: 'oauth_google',
      });

      if (result.createdSessionId && result.setActive) {
        await result.setActive({
          session: result.createdSessionId,
        });
      } else {
        setError(
          'La connexion Google n’a pas abouti. Réessaie.'
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'La connexion Google a échoué.'
      );
    } finally {
      setLoading(false);
    }
  }

  if (!ready) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    );
  }

  if (isSignedIn) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>handleLater</Text>

        <Text style={styles.subtitle}>
          Bienvenue{' '}
          {user?.firstName ||
            user?.emailAddresses[0]?.emailAddress}
        </Text>

        <Pressable
          style={styles.primaryButton}
          onPress={() => signOut()}
        >
          <Text style={styles.buttonText}>
            Se déconnecter
          </Text>
        </Pressable>

        <StatusBar style="dark" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>handleLater</Text>

        <Text style={styles.subtitle}>
          {needsSecondFactor
            ? 'Vérification de sécurité'
            : needsVerification
              ? 'Vérifie ton adresse e-mail'
              : mode === 'sign-in'
                ? 'Connecte-toi à ton compte'
                : 'Crée ton compte'}
        </Text>

        {needsSecondFactor ? (
          <>
            <Text style={styles.description}>
              Un code de sécurité a été envoyé à ton adresse
              e-mail. Saisis ce code pour terminer ta connexion.
            </Text>

            <TextInput
              style={styles.input}
              placeholder="Code de sécurité"
              placeholderTextColor="#94A3B8"
              value={code}
              onChangeText={setCode}
              keyboardType="number-pad"
              autoCapitalize="none"
            />

            <Pressable
              style={styles.primaryButton}
              onPress={handleVerifySecondFactor}
              disabled={loading || !code.trim()}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.buttonText}>
                  Vérifier et se connecter
                </Text>
              )}
            </Pressable>
          </>
        ) : needsVerification ? (
          <>
            <Text style={styles.description}>
              Saisis le code envoyé à {email}.
            </Text>

            <TextInput
              style={styles.input}
              placeholder="Code de vérification"
              placeholderTextColor="#94A3B8"
              value={code}
              onChangeText={setCode}
              keyboardType="number-pad"
              autoCapitalize="none"
            />

            <Pressable
              style={styles.primaryButton}
              onPress={handleVerifyEmail}
              disabled={loading || !code.trim()}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.buttonText}>
                  Vérifier mon adresse
                </Text>
              )}
            </Pressable>
          </>
        ) : (
          <>
            <TextInput
              style={styles.input}
              placeholder="Adresse e-mail"
              placeholderTextColor="#94A3B8"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
            />

            <TextInput
              style={styles.input}
              placeholder="Mot de passe"
              placeholderTextColor="#94A3B8"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
              autoComplete={
                mode === 'sign-in'
                  ? 'current-password'
                  : 'new-password'
              }
            />

            <Pressable
              style={styles.primaryButton}
              onPress={handleEmailAuth}
              disabled={loading || !email.trim() || !password}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.buttonText}>
                  {mode === 'sign-in'
                    ? 'Se connecter'
                    : 'Créer mon compte'}
                </Text>
              )}
            </Pressable>

            <View style={styles.separator}>
              <View style={styles.separatorLine} />

              <Text style={styles.separatorText}>OU</Text>

              <View style={styles.separatorLine} />
            </View>

            <Pressable
              style={styles.googleButton}
              onPress={handleGoogleSignIn}
              disabled={loading}
            >
              <Text style={styles.googleButtonText}>
                Continuer avec Google
              </Text>
            </Pressable>

            <Pressable
              style={styles.switchButton}
              onPress={() => {
                setMode(
                  mode === 'sign-in' ? 'sign-up' : 'sign-in'
                );
                setError('');
                setNeedsVerification(false);
                setNeedsSecondFactor(false);
                setCode('');
              }}
            >
              <Text style={styles.switchText}>
                {mode === 'sign-in'
                  ? 'Pas encore de compte ? Créer un compte'
                  : 'Déjà inscrit ? Se connecter'}
              </Text>
            </Pressable>
          </>
        )}

        {!!error && (
          <Text style={styles.error}>{error}</Text>
        )}
      </ScrollView>

      <StatusBar style="dark" />
    </KeyboardAvoidingView>
  );
}

export default function App() {
  if (!publishableKey) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>
          Configuration Clerk manquante.
        </Text>
      </View>
    );
  }

  return (
    <ClerkProvider
      publishableKey={publishableKey}
      tokenCache={tokenCache}
    >
      <ClerkLoaded>
        <AuthenticatedApp />
      </ClerkLoaded>
    </ClerkProvider>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 28,
  },
  center: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    color: '#172554',
    textAlign: 'center',
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 18,
    color: '#475569',
    textAlign: 'center',
    marginBottom: 30,
  },
  description: {
    color: '#475569',
    textAlign: 'center',
    marginBottom: 18,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 15,
    fontSize: 16,
    color: '#0F172A',
    marginBottom: 14,
  },
  primaryButton: {
    backgroundColor: '#2563EB',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 6,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  googleButton: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 15,
    alignItems: 'center',
  },
  googleButtonText: {
    color: '#172554',
    fontSize: 16,
    fontWeight: '600',
  },
  separator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginVertical: 22,
  },
  separatorLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#CBD5E1',
  },
  separatorText: {
    color: '#94A3B8',
    fontSize: 12,
  },
  switchButton: {
    alignItems: 'center',
    padding: 18,
  },
  switchText: {
    color: '#2563EB',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  error: {
    color: '#DC2626',
    textAlign: 'center',
    marginTop: 16,
  },
});
