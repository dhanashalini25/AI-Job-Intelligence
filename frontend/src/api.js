const API_URL = "http://localhost:5000/api/jobs";

// ========================================
// GET ALL JOBS
// ========================================

export async function getJobs() {
  const response = await fetch(API_URL);

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));

    throw new Error(
      error.error || "Failed to fetch jobs"
    );
  }

  return response.json();
}

// ========================================
// CREATE JOB
// ========================================

export async function createJob(jobData) {
  const response = await fetch(API_URL, {
    method: "POST",

    headers: {
      "Content-Type": "application/json",
    },

    body: JSON.stringify(jobData),
  });

  const data = await response
    .json()
    .catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.error || "Failed to create job"
    );
  }

  return data;
}

// ========================================
// UPDATE JOB
// ========================================

export async function updateJob(jobId, jobData) {
  const response = await fetch(
    `${API_URL}/${jobId}`,
    {
      method: "PUT",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify(jobData),
    }
  );

  const data = await response
    .json()
    .catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.error || "Failed to update job"
    );
  }

  return data;
}

// ========================================
// DELETE JOB
// ========================================

export async function deleteJob(jobId) {
  const response = await fetch(
    `${API_URL}/${jobId}`,
    {
      method: "DELETE",
    }
  );

  const data = await response
    .json()
    .catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.error || "Failed to delete job"
    );
  }

  return data;
}

// ========================================
// AI JOB ANALYZER
// ========================================

export async function analyzeJobDescription(
  jobDescription,
  mySkills
) {
  const payload = {
    job_description: String(
      jobDescription || ""
    ).trim(),

    my_skills: String(
      mySkills || ""
    ).trim(),
  };

  console.log(
    "========== AI REQUEST =========="
  );

  console.log(
    "Job Description:",
    payload.job_description
  );

  console.log(
    "My Skills:",
    payload.my_skills
  );

  console.log(
    "Payload:",
    payload
  );

  console.log(
    "================================"
  );

  const response = await fetch(
    `${API_URL}/analyze`,
    {
      method: "POST",

      headers: {
        "Content-Type":
          "application/json",
      },

      body: JSON.stringify(payload),
    }
  );

  const data = await response
    .json()
    .catch(() => ({}));

  console.log(
    "========== AI RESPONSE =========="
  );

  console.log(
    "Response:",
    data
  );

  console.log(
    "================================="
  );

  if (!response.ok) {
    throw new Error(
      data.error ||
        "Failed to analyze job description"
    );
  }

  return data;
}