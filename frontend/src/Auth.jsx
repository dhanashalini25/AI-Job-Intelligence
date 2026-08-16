import { useState } from "react";
import { supabase } from "./supabase";

function Auth({ onLogin }) {
  const [mode, setMode] = useState("login");

  const [email, setEmail] =
    useState("");

  const [password, setPassword] =
    useState("");

  const [loading, setLoading] =
    useState(false);

  const [message, setMessage] =
    useState("");

  async function handleSubmit(event) {
    event.preventDefault();

    setMessage("");

    if (!email.trim()) {
      setMessage(
        "Please enter your email."
      );
      return;
    }

    if (!password.trim()) {
      setMessage(
        "Please enter your password."
      );
      return;
    }

    try {
      setLoading(true);

      if (mode === "login") {
        const {
          data,
          error,
        } =
          await supabase.auth.signInWithPassword(
            {
              email,
              password,
            }
          );

        if (error) {
          throw error;
        }

        onLogin(
          data.user
        );
      } else {
        const {
          data,
          error,
        } =
          await supabase.auth.signUp(
            {
              email,
              password,
            }
          );

        if (error) {
          throw error;
        }

        if (
          data.session
        ) {
          onLogin(
            data.user
          );
        } else {
          setMessage(
            "Registration successful. Check your email to verify your account."
          );
        }
      }
    } catch (error) {
      console.error(
        "Authentication error:",
        error
      );

      setMessage(
        error.message ||
          "Authentication failed."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page">

      <div className="auth-card">

        <div className="auth-logo">
          AI
        </div>

        <h1>
          AI Job Intelligence
        </h1>

        <p className="auth-subtitle">
          {mode === "login"
            ? "Sign in to your career dashboard"
            : "Create your career intelligence account"}
        </p>

        <form
          onSubmit={
            handleSubmit
          }
        >

          <label>
            Email
          </label>

          <input
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) =>
              setEmail(
                event.target.value
              )
            }
          />

          <label>
            Password
          </label>

          <input
            type="password"
            placeholder="Enter your password"
            value={password}
            onChange={(event) =>
              setPassword(
                event.target.value
              )
            }
          />

          {message && (
            <div className="auth-message">
              {message}
            </div>
          )}

          <button
            className="primary-button auth-button"
            type="submit"
            disabled={
              loading
            }
          >
            {loading
              ? "Please wait..."
              : mode === "login"
              ? "Login"
              : "Create Account"}
          </button>

        </form>

        <div className="auth-switch">

          {mode === "login" ? (
            <>
              Don't have an account?

              <button
                type="button"
                onClick={() =>
                  setMode(
                    "register"
                  )
                }
              >
                Create account
              </button>
            </>
          ) : (
            <>
              Already have an account?

              <button
                type="button"
                onClick={() =>
                  setMode(
                    "login"
                  )
                }
              >
                Login
              </button>
            </>
          )}

        </div>

      </div>

    </div>
  );
}

export default Auth;