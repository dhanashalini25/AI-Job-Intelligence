import { useEffect, useMemo, useState } from "react";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";

import {
  getJobs,
  createJob,
  updateJob,
  deleteJob,
  analyzeJobDescription,
} from "./api";

import { supabase } from "./supabase";
import Auth from "./Auth";

import "./index.css";

// ========================================
// HELPERS
// ========================================

function getToday() {
  return new Date()
    .toISOString()
    .split("T")[0];
}

function scoreColor(score) {
  const value = Number(score);

  if (value >= 80) {
    return "#16a34a";
  }

  if (value >= 60) {
    return "#ca8a04";
  }

  return "#dc2626";
}

// ========================================
// PRIORITY
// ========================================

function getPriority(job) {
  const score = Number(
    job.match_score || 0
  );

  let priority = 0;

  if (score >= 80) {
    priority += 50;
  } else if (score >= 60) {
    priority += 35;
  } else {
    priority += 20;
  }

  if (job.status === "Interview") {
    priority += 30;
  } else if (
    job.status === "Assessment"
  ) {
    priority += 25;
  } else if (
    job.status === "Applied"
  ) {
    priority += 15;
  }

  if (job.deadline) {
    const today = new Date();

    today.setHours(0, 0, 0, 0);

    const deadline =
      new Date(job.deadline);

    deadline.setHours(
      0,
      0,
      0,
      0
    );

    const difference =
      deadline.getTime() -
      today.getTime();

    const daysLeft =
      Math.ceil(
        difference /
          (1000 *
            60 *
            60 *
            24)
      );

    if (daysLeft < 0) {
      priority += 25;
    } else if (daysLeft <= 2) {
      priority += 20;
    } else if (daysLeft <= 7) {
      priority += 10;
    }
  }

  if (priority >= 70) {
    return {
      label: "HIGH",
      icon: "🔥",
      className: "high",
      score: priority,
    };
  }

  if (priority >= 45) {
    return {
      label: "MEDIUM",
      icon: "🟡",
      className: "medium",
      score: priority,
    };
  }

  return {
    label: "LOW",
    icon: "🟢",
    className: "low",
    score: priority,
  };
}

function getPriorityStyle(priority) {
  if (priority.className === "high") {
    return {
      background: "#fee2e2",
      color: "#b91c1c",
      border:
        "1px solid #fecaca",
    };
  }

  if (
    priority.className === "medium"
  ) {
    return {
      background: "#fef3c7",
      color: "#92400e",
      border:
        "1px solid #fde68a",
    };
  }

  return {
    background: "#dcfce7",
    color: "#166534",
    border:
      "1px solid #bbf7d0",
  };
}

// ========================================
// APP
// ========================================

function App() {
  // ======================================
  // AUTH
  // ======================================

  const [user, setUser] =
    useState(null);

  const [authLoading, setAuthLoading] =
    useState(true);

  // ======================================
  // JOBS
  // ======================================

  const [jobs, setJobs] = useState([]);

  const [loading, setLoading] =
    useState(true);

  const [editingJobId, setEditingJobId] =
    useState(null);

  // ======================================
  // FILTERS
  // ======================================

  const [searchTerm, setSearchTerm] =
    useState("");

  const [statusFilter, setStatusFilter] =
    useState("All");

  const [priorityFilter, setPriorityFilter] =
    useState("All");

  // ======================================
  // AI
  // ======================================

  const [mySkills, setMySkills] =
    useState(
      "JavaScript, React, Node.js, Python, SQL, Git"
    );

  const [jobDescription, setJobDescription] =
    useState("");

  const [analysis, setAnalysis] =
    useState(null);

  const [analyzing, setAnalyzing] =
    useState(false);

  // ======================================
  // FORM
  // ======================================

  const [form, setForm] = useState({
    company_name: "",
    job_title: "",
    location: "",
    job_url: "",
    salary: "",
    status: "Applied",
    applied_date: getToday(),
    deadline: "",
    notes: "",
  });

  // ======================================
  // AUTH CHECK
  // ======================================

  useEffect(() => {
    let mounted = true;

    async function checkUser() {
      try {
        const {
          data,
          error,
        } =
          await supabase.auth.getSession();

        if (error) {
          throw error;
        }

        if (mounted) {
          setUser(
            data?.session?.user ||
              null
          );

          setAuthLoading(false);
        }
      } catch (error) {
        console.error(
          "Session error:",
          error
        );

        if (mounted) {
          setUser(null);
          setAuthLoading(false);
        }
      }
    }

    checkUser();

    const {
      data: listener,
    } =
      supabase.auth.onAuthStateChange(
        (_event, session) => {
          setUser(
            session?.user || null
          );

          setAuthLoading(false);
        }
      );

    return () => {
      mounted = false;

      listener.subscription.unsubscribe();
    };
  }, []);

  // ======================================
  // LOAD JOBS
  // ======================================

  async function loadJobs() {
    try {
      setLoading(true);

      const data = await getJobs();

      setJobs(
        Array.isArray(data)
          ? data
          : []
      );
    } catch (error) {
      console.error(
        "Failed to load jobs:",
        error
      );

      alert(
        error.message ||
          "Failed to load jobs."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (user) {
      loadJobs();
    } else {
      setJobs([]);
      setLoading(false);
    }
  }, [user]);

  // ======================================
  // LOGOUT
  // ======================================

  async function handleLogout() {
    try {
      const {
        error,
      } = await supabase.auth.signOut();

      if (error) {
        throw error;
      }

      setUser(null);
      setJobs([]);
      setAnalysis(null);

      resetForm();
    } catch (error) {
      console.error(
        "Logout error:",
        error
      );

      alert(
        error.message ||
          "Logout failed."
      );
    }
  }

  // ======================================
  // BASIC STATS
  // ======================================

  const totalJobs = jobs.length;

  const appliedJobs =
    jobs.filter(
      (job) =>
        job.status === "Applied"
    ).length;

  const interviewJobs =
    jobs.filter(
      (job) =>
        job.status === "Interview"
    ).length;

  const assessmentJobs =
    jobs.filter(
      (job) =>
        job.status === "Assessment"
    ).length;

  const rejectedJobs =
    jobs.filter(
      (job) =>
        job.status === "Rejected"
    ).length;

  const offerJobs =
    jobs.filter(
      (job) =>
        job.status === "Offer"
    ).length;

  // ======================================
  // AI STATS
  // ======================================

  const jobsWithScores =
    jobs.filter(
      (job) =>
        job.match_score !== null &&
        job.match_score !== undefined
    );

  const averageMatchScore =
    jobsWithScores.length > 0
      ? Math.round(
          jobsWithScores.reduce(
            (sum, job) =>
              sum +
              Number(
                job.match_score
              ),
            0
          ) /
            jobsWithScores.length
        )
      : 0;

  const highestMatchScore =
    jobsWithScores.length > 0
      ? Math.max(
          ...jobsWithScores.map(
            (job) =>
              Number(
                job.match_score
              )
          )
        )
      : 0;

  // ======================================
  // PRIORITY STATS
  // ======================================

  const highPriorityJobs =
    jobs.filter(
      (job) =>
        getPriority(job)
          .className === "high"
    ).length;

  const mediumPriorityJobs =
    jobs.filter(
      (job) =>
        getPriority(job)
          .className === "medium"
    ).length;

  const lowPriorityJobs =
    jobs.filter(
      (job) =>
        getPriority(job)
          .className === "low"
    ).length;

  // ======================================
  // STATUS CHART
  // ======================================

  const statusChartData = [
    {
      name: "Applied",
      value: appliedJobs,
    },
    {
      name: "Interview",
      value: interviewJobs,
    },
    {
      name: "Assessment",
      value: assessmentJobs,
    },
    {
      name: "Rejected",
      value: rejectedJobs,
    },
    {
      name: "Offer",
      value: offerJobs,
    },
  ].filter(
    (item) =>
      item.value > 0
  );

  // ======================================
  // PRIORITY CHART
  // ======================================

  const priorityChartData = [
    {
      name: "High",
      value: highPriorityJobs,
    },
    {
      name: "Medium",
      value: mediumPriorityJobs,
    },
    {
      name: "Low",
      value: lowPriorityJobs,
    },
  ].filter(
    (item) =>
      item.value > 0
  );

  // ======================================
  // MATCH SCORE CHART
  // ======================================

  const matchScoreChartData =
    jobsWithScores.map(
      (job) => ({
        name:
          job.company_name ||
          "Unknown",

        score:
          Number(
            job.match_score
          ),
      })
    );

  // ======================================
  // SKILL GAP DATA
  // ======================================

  const skillGapData = useMemo(() => {
    const counts = {};

    jobs.forEach((job) => {
      if (
        Array.isArray(
          job.missing_skills
        )
      ) {
        job.missing_skills.forEach(
          (skill) => {
            const key =
              String(skill)
                .toLowerCase()
                .trim();

            if (!key) {
              return;
            }

            counts[key] =
              (counts[key] || 0) + 1;
          }
        );
      }
    });

    return Object.entries(
      counts
    )
      .map(
        ([name, count]) => ({
          name,
          count,
        })
      )
      .sort(
        (a, b) =>
          b.count - a.count
      )
      .slice(0, 8);
  }, [jobs]);

  // ======================================
  // FILTER JOBS
  // ======================================

  const filteredJobs =
    jobs.filter((job) => {
      const search =
        searchTerm
          .toLowerCase()
          .trim();

      const company =
        String(
          job.company_name || ""
        ).toLowerCase();

      const title =
        String(
          job.job_title || ""
        ).toLowerCase();

      const location =
        String(
          job.location || ""
        ).toLowerCase();

      const matchesSearch =
        company.includes(search) ||
        title.includes(search) ||
        location.includes(search);

      const matchesStatus =
        statusFilter === "All" ||
        job.status ===
          statusFilter;

      const priority =
        getPriority(job);

      const matchesPriority =
        priorityFilter === "All" ||
        priority.label ===
          priorityFilter;

      return (
        matchesSearch &&
        matchesStatus &&
        matchesPriority
      );
    });

  // ======================================
  // FORM CHANGE
  // ======================================

  function handleChange(event) {
    const {
      name,
      value,
    } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  // ======================================
  // RESET FORM
  // ======================================

  function resetForm() {
    setForm({
      company_name: "",
      job_title: "",
      location: "",
      job_url: "",
      salary: "",
      status: "Applied",
      applied_date: getToday(),
      deadline: "",
      notes: "",
    });

    setEditingJobId(null);
  }

  // ======================================
  // ANALYZE JOB
  // ======================================

  async function handleAnalyze() {
    const skills =
      mySkills.trim();

    const jd =
      jobDescription.trim();

    if (!skills) {
      alert(
        "Please enter your skills."
      );
      return;
    }

    if (!jd) {
      alert(
        "Please enter a job description."
      );
      return;
    }

    try {
      setAnalyzing(true);

      const result =
        await analyzeJobDescription(
          jd,
          skills
        );

      console.log(
        "========== AI RESPONSE =========="
      );

      console.log(result);

      console.log(
        "=================================="
      );

      const normalized = {
        success:
          result.success === true,

        summary:
          result.summary || "",

        skills:
          Array.isArray(
            result.skills
          )
            ? result.skills
            : [],

        skill_count:
          Number(
            result.skill_count || 0
          ),

        matched_skills:
          Array.isArray(
            result.matched_skills
          )
            ? result.matched_skills
            : [],

        matched_skill_count:
          Number(
            result.matched_skill_count ||
              0
          ),

        missing_skills:
          Array.isArray(
            result.missing_skills
          )
            ? result.missing_skills
            : [],

        missing_skill_count:
          Number(
            result.missing_skill_count ||
              0
          ),

        match_score:
          Number(
            result.match_score || 0
          ),

        experience:
          Array.isArray(
            result.experience
          )
            ? result.experience
            : [
                "Not specified",
              ],

        analyzed_at:
          result.analyzed_at ||
          null,
      };

      setAnalysis(
        normalized
      );
    } catch (error) {
      console.error(
        "Analysis failed:",
        error
      );

      alert(
        error.message ||
          "Failed to analyze job."
      );
    } finally {
      setAnalyzing(false);
    }
  }

  // ======================================
  // SAVE JOB
  // ======================================

  async function handleSubmit(event) {
    event.preventDefault();

    if (
      !form.company_name.trim()
    ) {
      alert(
        "Company name is required."
      );
      return;
    }

    if (
      !form.job_title.trim()
    ) {
      alert(
        "Job title is required."
      );
      return;
    }

    try {
      const jobData = {
        ...form,

        match_score:
          analysis !== null
            ? Number(
                analysis.match_score
              )
            : null,

        matched_skills:
          analysis?.matched_skills ||
          [],

        missing_skills:
          analysis?.missing_skills ||
          [],
      };

      let savedJob;

      if (editingJobId) {
        savedJob =
          await updateJob(
            editingJobId,
            jobData
          );

        setJobs(
          (previous) =>
            previous.map(
              (job) =>
                job.id ===
                editingJobId
                  ? savedJob
                  : job
            )
        );

        alert(
          "Job updated successfully."
        );
      } else {
        savedJob =
          await createJob(
            jobData
          );

        setJobs(
          (previous) => [
            savedJob,
            ...previous,
          ]
        );

        alert(
          "Job added successfully."
        );
      }

      resetForm();

      setAnalysis(null);
    } catch (error) {
      console.error(
        "Save error:",
        error
      );

      alert(
        error.message ||
          "Failed to save job."
      );
    }
  }

  // ======================================
  // EDIT
  // ======================================

  function handleEdit(job) {
    setEditingJobId(
      job.id
    );

    setForm({
      company_name:
        job.company_name || "",

      job_title:
        job.job_title || "",

      location:
        job.location || "",

      job_url:
        job.job_url || "",

      salary:
        job.salary || "",

      status:
        job.status || "Applied",

      applied_date:
        job.applied_date ||
        getToday(),

      deadline:
        job.deadline || "",

      notes:
        job.notes || "",
    });

    if (
      job.match_score !==
        null &&
      job.match_score !==
        undefined
    ) {
      const matched =
        Array.isArray(
          job.matched_skills
        )
          ? job.matched_skills
          : [];

      const missing =
        Array.isArray(
          job.missing_skills
        )
          ? job.missing_skills
          : [];

      setAnalysis({
        success: true,

        summary:
          "Previously analyzed",

        skills: [
          ...matched,
          ...missing,
        ],

        skill_count:
          matched.length +
          missing.length,

        matched_skills:
          matched,

        matched_skill_count:
          matched.length,

        missing_skills:
          missing,

        missing_skill_count:
          missing.length,

        match_score:
          Number(
            job.match_score
          ),

        experience: [
          "Previously analyzed",
        ],
      });
    } else {
      setAnalysis(null);
    }

    document
      .getElementById(
        "job-form"
      )
      ?.scrollIntoView({
        behavior: "smooth",
      });
  }

  // ======================================
  // DELETE
  // ======================================

  async function handleDelete(jobId) {
    const confirmed =
      window.confirm(
        "Are you sure you want to delete this job?"
      );

    if (!confirmed) {
      return;
    }

    try {
      await deleteJob(jobId);

      setJobs(
        (previous) =>
          previous.filter(
            (job) =>
              job.id !== jobId
          )
      );
    } catch (error) {
      console.error(
        "Delete error:",
        error
      );

      alert(
        error.message ||
          "Failed to delete job."
      );
    }
  }

  // ======================================
  // NAVIGATION
  // ======================================

  function scrollToSection(id) {
    document
      .getElementById(id)
      ?.scrollIntoView({
        behavior: "smooth",
      });
  }

  // ======================================
  // AUTH LOADING
  // ======================================

  if (authLoading) {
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
            Loading your account...
          </p>

        </div>

      </div>
    );
  }

  // ======================================
  // NOT LOGGED IN
  // ======================================

  if (!user) {
    return (
      <Auth
        onLogin={(loggedInUser) =>
          setUser(
            loggedInUser
          )
        }
      />
    );
  }

  // ======================================
  // DASHBOARD
  // ======================================

  return (
    <div className="dashboard-layout">

      {/* ==================================
          SIDEBAR
      ================================== */}

      <aside className="sidebar">

        <div className="sidebar-logo">

          <div className="logo-icon">
            AI
          </div>

          <div>
            <strong>
              Job Intelligence
            </strong>

            <span>
              AI Career Assistant
            </span>
          </div>

        </div>

        <nav className="sidebar-nav">

          <button
            type="button"
            className="sidebar-item active"
            onClick={() =>
              window.scrollTo({
                top: 0,
                behavior: "smooth",
              })
            }
          >
            <span>
              📊
            </span>

            Dashboard
          </button>

          <button
            type="button"
            className="sidebar-item"
            onClick={() =>
              scrollToSection(
                "applications"
              )
            }
          >
            <span>
              💼
            </span>

            Applications
          </button>

          <button
            type="button"
            className="sidebar-item"
            onClick={() =>
              scrollToSection(
                "ai-analyzer"
              )
            }
          >
            <span>
              🤖
            </span>

            AI Analyzer
          </button>

          <button
            type="button"
            className="sidebar-item"
            onClick={() =>
              scrollToSection(
                "analytics"
              )
            }
          >
            <span>
              📈
            </span>

            Analytics
          </button>

          <button
            type="button"
            className="sidebar-item"
            onClick={() =>
              scrollToSection(
                "priority"
              )
            }
          >
            <span>
              🎯
            </span>

            Priority
          </button>

        </nav>

        <div className="sidebar-footer">

          <div className="sidebar-user">

            <div className="user-avatar">
              {(user?.email ||
                "U")
                .charAt(0)
                .toUpperCase()}
            </div>

            <div>
              <strong>
                {user?.email ||
                  "User"}
              </strong>

              <span>
                Job Seeker
              </span>
            </div>

          </div>

          <button
            type="button"
            className="logout-button"
            onClick={
              handleLogout
            }
          >
            🚪 Logout
          </button>

        </div>

      </aside>

      {/* ==================================
          MAIN CONTENT
      ================================== */}

      <main className="main-content">

        <div className="app-container">

          {/* HEADER */}

          <header className="dashboard-header">

            <h1>
              AI-Powered Job Tracker
            </h1>

            <p>
              Track, analyze and
              prioritize your job
              applications.
            </p>

          </header>

          {/* BASIC STATS */}

          <section>

            <div className="stats-grid">

              <div className="stat-card">
                <h3>
                  Total Applications
                </h3>
                <p>
                  {totalJobs}
                </p>
              </div>

              <div className="stat-card">
                <h3>
                  Applied
                </h3>
                <p>
                  {appliedJobs}
                </p>
              </div>

              <div className="stat-card">
                <h3>
                  Interviews
                </h3>
                <p>
                  {interviewJobs}
                </p>
              </div>

              <div className="stat-card">
                <h3>
                  Assessments
                </h3>
                <p>
                  {assessmentJobs}
                </p>
              </div>

              <div className="stat-card">
                <h3>
                  Rejected
                </h3>
                <p>
                  {rejectedJobs}
                </p>
              </div>

              <div className="stat-card">
                <h3>
                  Offers
                </h3>
                <p>
                  {offerJobs}
                </p>
              </div>

            </div>

          </section>

          {/* PRIORITY */}

          <section
            id="priority"
            className="form-card"
          >

            <h2>
              🎯 Job Priority Dashboard
            </h2>

            <p>
              Priority is calculated from
              AI match score, application
              status and deadline.
            </p>

            <div className="stats-grid">

              <div className="stat-card">
                <h3>
                  🔥 High Priority
                </h3>
                <p>
                  {highPriorityJobs}
                </p>
              </div>

              <div className="stat-card">
                <h3>
                  🟡 Medium Priority
                </h3>
                <p>
                  {mediumPriorityJobs}
                </p>
              </div>

              <div className="stat-card">
                <h3>
                  🟢 Low Priority
                </h3>
                <p>
                  {lowPriorityJobs}
                </p>
              </div>

            </div>

            {priorityChartData.length >
              0 && (

              <div
                className="chart-card"
                style={{
                  marginTop:
                    "25px",
                }}
              >

                <ResponsiveContainer
                  width="100%"
                  height={300}
                >

                  <PieChart>

                    <Pie
                      data={
                        priorityChartData
                      }
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={100}
                      label
                    >

                      {priorityChartData.map(
                        (
                          entry,
                          index
                        ) => (
                          <Cell
                            key={
                              `${entry.name}-${index}`
                            }
                          />
                        )
                      )}

                    </Pie>

                    <Tooltip />

                    <Legend />

                  </PieChart>

                </ResponsiveContainer>

              </div>

            )}

          </section>

          {/* ANALYTICS */}

          <section
            id="analytics"
            className="form-card"
          >

            <h2>
              📊 Application Analytics
            </h2>

            <div className="stats-grid">

              <div className="stat-card">

                <h3>
                  Average AI Match
                </h3>

                <p
                  style={{
                    color:
                      scoreColor(
                        averageMatchScore
                      ),
                  }}
                >
                  {
                    averageMatchScore
                  }%
                </p>

              </div>

              <div className="stat-card">

                <h3>
                  Highest Match
                </h3>

                <p
                  style={{
                    color:
                      scoreColor(
                        highestMatchScore
                      ),
                  }}
                >
                  {
                    highestMatchScore
                  }%
                </p>

              </div>

              <div className="stat-card">

                <h3>
                  Analyzed Jobs
                </h3>

                <p>
                  {
                    jobsWithScores.length
                  }
                </p>

              </div>

              <div className="stat-card">

                <h3>
                  Skill Gaps
                </h3>

                <p>
                  {
                    skillGapData.length
                  }
                </p>

              </div>

            </div>

            <div className="chart-grid">

              <div className="chart-card">

                <h3>
                  Applications by Status
                </h3>

                {statusChartData.length >
                0 ? (

                  <ResponsiveContainer
                    width="100%"
                    height={300}
                  >

                    <PieChart>

                      <Pie
                        data={
                          statusChartData
                        }
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={100}
                        label
                      >

                        {statusChartData.map(
                          (
                            entry,
                            index
                          ) => (
                            <Cell
                              key={
                                `${entry.name}-${index}`
                              }
                            />
                          )
                        )}

                      </Pie>

                      <Tooltip />

                      <Legend />

                    </PieChart>

                  </ResponsiveContainer>

                ) : (

                  <p>
                    Add applications to
                    see the chart.
                  </p>

                )}

              </div>

              <div className="chart-card">

                <h3>
                  AI Match Scores
                </h3>

                {matchScoreChartData.length >
                0 ? (

                  <ResponsiveContainer
                    width="100%"
                    height={300}
                  >

                    <BarChart
                      data={
                        matchScoreChartData
                      }
                    >

                      <CartesianGrid />

                      <XAxis
                        dataKey="name"
                      />

                      <YAxis
                        domain={[
                          0,
                          100,
                        ]}
                      />

                      <Tooltip />

                      <Bar
                        dataKey="score"
                        name="Match Score"
                      />

                    </BarChart>

                  </ResponsiveContainer>

                ) : (

                  <p>
                    Analyze jobs to see
                    match scores.
                  </p>

                )}

              </div>

            </div>

            <div
              className="chart-card"
              style={{
                marginTop:
                  "20px",
              }}
            >

              <h3>
                Most Common Skill Gaps
              </h3>

              {skillGapData.length >
              0 ? (

                <ResponsiveContainer
                  width="100%"
                  height={300}
                >

                  <BarChart
                    data={
                      skillGapData
                    }
                    layout="vertical"
                  >

                    <CartesianGrid />

                    <XAxis
                      type="number"
                      allowDecimals={
                        false
                      }
                    />

                    <YAxis
                      type="category"
                      dataKey="name"
                    />

                    <Tooltip />

                    <Bar
                      dataKey="count"
                      name="Jobs"
                    />

                  </BarChart>

                </ResponsiveContainer>

              ) : (

                <p>
                  No skill-gap data yet.
                </p>

              )}

            </div>

          </section>

          {/* AI ANALYZER */}

          <section
            id="ai-analyzer"
            className="form-card"
          >

            <h2>
              🤖 AI Job Match Analyzer
            </h2>

            <p>
              Paste a job description and
              compare it with your skills.
            </p>

            <label>
              <strong>
                My Skills
              </strong>
            </label>

            <textarea
              value={
                mySkills
              }
              onChange={(event) =>
                setMySkills(
                  event.target.value
                )
              }
              rows="4"
              placeholder="JavaScript, React, Node.js, Python, SQL, Git"
              style={{
                marginTop:
                  "8px",
                marginBottom:
                  "15px",
              }}
            />

            <label>
              <strong>
                Job Description
              </strong>
            </label>

            <textarea
              value={
                jobDescription
              }
              onChange={(event) =>
                setJobDescription(
                  event.target.value
                )
              }
              rows="10"
              placeholder="Paste the complete job description here..."
              style={{
                marginTop:
                  "8px",
                marginBottom:
                  "15px",
              }}
            />

            <button
              className="primary-button"
              type="button"
              onClick={
                handleAnalyze
              }
              disabled={
                analyzing
              }
            >
              {analyzing
                ? "Analyzing..."
                : "Analyze Job Match"}
            </button>

            {analysis && (

              <div className="analysis-result">

                <h2>
                  AI Analysis Result
                </h2>

                <div className="match-score">

                  <div
                    className="match-score-value"
                    style={{
                      color:
                        scoreColor(
                          analysis.match_score
                        ),
                    }}
                  >
                    {
                      analysis.match_score
                    }%
                  </div>

                  <div className="match-score-label">
                    Match Score
                  </div>

                </div>

                <div className="stats-grid">

                  <div className="stat-card">
                    <h3>
                      Required Skills
                    </h3>
                    <p>
                      {
                        analysis.skill_count
                      }
                    </p>
                  </div>

                  <div className="stat-card">
                    <h3>
                      Matched Skills
                    </h3>
                    <p>
                      {
                        analysis.matched_skill_count
                      }
                    </p>
                  </div>

                  <div className="stat-card">
                    <h3>
                      Missing Skills
                    </h3>
                    <p>
                      {
                        analysis.missing_skill_count
                      }
                    </p>
                  </div>

                </div>

                <h3>
                  Matching Skills
                </h3>

                <div className="skill-list">

                  {analysis.matched_skills.map(
                    (skill) => (

                      <span
                        className="skill-badge skill-matched"
                        key={
                          skill
                        }
                      >
                        {skill}
                      </span>

                    )
                  )}

                </div>

                <h3
                  style={{
                    marginTop:
                      "20px",
                  }}
                >
                  Skill Gaps
                </h3>

                <div className="skill-list">

                  {analysis.missing_skills.map(
                    (skill) => (

                      <span
                        className="skill-badge skill-missing"
                        key={
                          skill
                        }
                      >
                        {skill}
                      </span>

                    )
                  )}

                </div>

                <h3
                  style={{
                    marginTop:
                      "20px",
                  }}
                >
                  Experience Requirement
                </h3>

                <p>
                  {analysis.experience.join(
                    ", "
                  )}
                </p>

              </div>

            )}

          </section>

          {/* JOB FORM */}

          <section
            id="job-form"
            className="form-card"
          >

            <h2>
              {editingJobId
                ? "Edit Job Application"
                : "Add Job Application"}
            </h2>

            <form
              className="job-form"
              onSubmit={
                handleSubmit
              }
            >

              <input
                type="text"
                name="company_name"
                placeholder="Company Name"
                value={
                  form.company_name
                }
                onChange={
                  handleChange
                }
              />

              <input
                type="text"
                name="job_title"
                placeholder="Job Title"
                value={
                  form.job_title
                }
                onChange={
                  handleChange
                }
              />

              <input
                type="text"
                name="location"
                placeholder="Location"
                value={
                  form.location
                }
                onChange={
                  handleChange
                }
              />

              <input
                type="url"
                name="job_url"
                placeholder="Job URL"
                value={
                  form.job_url
                }
                onChange={
                  handleChange
                }
              />

              <input
                type="text"
                name="salary"
                placeholder="Salary"
                value={
                  form.salary
                }
                onChange={
                  handleChange
                }
              />

              <select
                name="status"
                value={
                  form.status
                }
                onChange={
                  handleChange
                }
              >

                <option value="Applied">
                  Applied
                </option>

                <option value="Interview">
                  Interview
                </option>

                <option value="Assessment">
                  Assessment
                </option>

                <option value="Rejected">
                  Rejected
                </option>

                <option value="Offer">
                  Offer
                </option>

              </select>

              <input
                type="date"
                name="applied_date"
                value={
                  form.applied_date
                }
                onChange={
                  handleChange
                }
              />

              <input
                type="date"
                name="deadline"
                value={
                  form.deadline
                }
                onChange={
                  handleChange
                }
              />

              <textarea
                name="notes"
                placeholder="Notes"
                value={
                  form.notes
                }
                onChange={
                  handleChange
                }
                rows="4"
              />

              {analysis && (

                <div
                  style={{
                    gridColumn:
                      "1 / -1",
                    padding:
                      "13px",
                    background:
                      "#eff6ff",
                    borderRadius:
                      "9px",
                  }}
                >

                  <strong>
                    AI Match Score:
                  </strong>{" "}

                  {
                    analysis.match_score
                  }%

                  <br />

                  <small>
                    This score will be
                    saved with the job.
                  </small>

                </div>

              )}

              <button
                className="primary-button"
                type="submit"
              >
                {editingJobId
                  ? "Update Job"
                  : "Add Job"}
              </button>

              {editingJobId && (

                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => {
                    resetForm();
                    setAnalysis(null);
                  }}
                >
                  Cancel
                </button>

              )}

            </form>

          </section>

          {/* APPLICATIONS */}

          <section id="applications">

            <h2>
              💼 My Applications
            </h2>

            <div
              className="search-container"
              style={{
                display:
                  "grid",
                gridTemplateColumns:
                  "2fr 1fr 1fr",
                gap:
                  "10px",
              }}
            >

              <input
                type="text"
                placeholder="Search company, title, location..."
                value={
                  searchTerm
                }
                onChange={(event) =>
                  setSearchTerm(
                    event.target.value
                  )
                }
              />

              <select
                value={
                  statusFilter
                }
                onChange={(event) =>
                  setStatusFilter(
                    event.target.value
                  )
                }
              >

                <option value="All">
                  All Statuses
                </option>

                <option value="Applied">
                  Applied
                </option>

                <option value="Interview">
                  Interview
                </option>

                <option value="Assessment">
                  Assessment
                </option>

                <option value="Rejected">
                  Rejected
                </option>

                <option value="Offer">
                  Offer
                </option>

              </select>

              <select
                value={
                  priorityFilter
                }
                onChange={(event) =>
                  setPriorityFilter(
                    event.target.value
                  )
                }
              >

                <option value="All">
                  All Priorities
                </option>

                <option value="HIGH">
                  🔥 High
                </option>

                <option value="MEDIUM">
                  🟡 Medium
                </option>

                <option value="LOW">
                  🟢 Low
                </option>

              </select>

            </div>

            {loading ? (

              <div className="empty-state">
                Loading jobs...
              </div>

            ) : filteredJobs.length ===
              0 ? (

              <div className="empty-state">
                No matching job
                applications found.
              </div>

            ) : (

              <div className="applications-grid">

                {filteredJobs.map(
                  (job) => {

                    const priority =
                      getPriority(
                        job
                      );

                    const priorityStyle =
                      getPriorityStyle(
                        priority
                      );

                    return (

                      <div
                        className="job-card"
                        key={
                          job.id
                        }
                      >

                        <h3>
                          {
                            job.job_title
                          }
                        </h3>

                        <p>
                          <strong>
                            Company:
                          </strong>{" "}
                          {
                            job.company_name
                          }
                        </p>

                        <p>
                          <strong>
                            Location:
                          </strong>{" "}
                          {
                            job.location ||
                            "Not specified"
                          }
                        </p>

                        <p>
                          <strong>
                            Status:
                          </strong>{" "}

                          <span className="status">
                            {
                              job.status
                            }
                          </span>
                        </p>

                        <div
                          style={{
                            display:
                              "inline-flex",
                            alignItems:
                              "center",
                            gap:
                              "6px",
                            padding:
                              "7px 12px",
                            marginTop:
                              "5px",
                            borderRadius:
                              "20px",
                            fontSize:
                              "12px",
                            fontWeight:
                              "800",
                            ...priorityStyle,
                          }}
                        >
                          {
                            priority.icon
                          }{" "}
                          {
                            priority.label
                          }{" "}
                          PRIORITY
                        </div>

                        {job.match_score !==
                          null &&
                          job.match_score !==
                            undefined && (

                          <div
                            style={{
                              marginTop:
                                "12px",
                              padding:
                                "12px",
                              background:
                                "#f8fafc",
                              borderRadius:
                                "9px",
                            }}
                          >

                            <strong>
                              AI Match:
                            </strong>{" "}

                            <span
                              style={{
                                color:
                                  scoreColor(
                                    job.match_score
                                  ),
                                fontWeight:
                                  "900",
                              }}
                            >
                              {
                                Number(
                                  job.match_score
                                )
                              }%
                            </span>

                          </div>

                        )}

                        {job.deadline && (
                          <p>
                            <strong>
                              Deadline:
                            </strong>{" "}
                            {
                              job.deadline
                            }
                          </p>
                        )}

                        {Array.isArray(
                          job.matched_skills
                        ) &&
                          job.matched_skills
                            .length >
                            0 && (

                            <div>

                              <strong>
                                Matched Skills:
                              </strong>

                              <div className="skill-list">

                                {job.matched_skills.map(
                                  (
                                    skill
                                  ) => (

                                    <span
                                      className="skill-badge skill-matched"
                                      key={
                                        skill
                                      }
                                    >
                                      {
                                        skill
                                      }
                                    </span>

                                  )
                                )}

                              </div>

                            </div>

                          )}

                        {Array.isArray(
                          job.missing_skills
                        ) &&
                          job.missing_skills
                            .length >
                            0 && (

                            <div
                              style={{
                                marginTop:
                                  "12px",
                              }}
                            >

                              <strong>
                                Skill Gaps:
                              </strong>

                              <div className="skill-list">

                                {job.missing_skills.map(
                                  (
                                    skill
                                  ) => (

                                    <span
                                      className="skill-badge skill-missing"
                                      key={
                                        skill
                                      }
                                    >
                                      {
                                        skill
                                      }
                                    </span>

                                  )
                                )}

                              </div>

                            </div>

                          )}

                        <p>
                          <strong>
                            Salary:
                          </strong>{" "}
                          {
                            job.salary ||
                            "Not specified"
                          }
                        </p>

                        {job.job_url && (

                          <a
                            className="job-link"
                            href={
                              job.job_url
                            }
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            View Job Posting →
                          </a>

                        )}

                        <div className="job-actions">

                          <button
                            className="edit-button"
                            onClick={() =>
                              handleEdit(
                                job
                              )
                            }
                          >
                            Edit
                          </button>

                          <button
                            className="delete-button"
                            onClick={() =>
                              handleDelete(
                                job.id
                              )
                            }
                          >
                            Delete
                          </button>

                        </div>

                      </div>

                    );
                  }
                )}

              </div>

            )}

          </section>

        </div>

      </main>

    </div>
  );
}

export default App;