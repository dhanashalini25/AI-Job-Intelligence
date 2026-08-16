const express = require("express");
const router = express.Router();

const supabase = require("../config/supabase");

// ========================================
// AVAILABLE SKILLS
// ========================================

const skills = [
  "javascript",
  "typescript",
  "react",
  "node.js",
  "express",
  "python",
  "java",
  "c++",
  "c#",
  "sql",
  "mongodb",
  "postgresql",
  "mysql",
  "aws",
  "azure",
  "gcp",
  "docker",
  "kubernetes",
  "git",
  "github",
  "html",
  "css",
  "tailwind",
  "bootstrap",
  "machine learning",
  "artificial intelligence",
  "tensorflow",
  "pytorch",
  "rest api",
  "restful api",
  "microservices",
  "data structures",
  "algorithms",
];

// ========================================
// NORMALIZE SKILL
// ========================================

function normalizeSkill(skill) {
  return skill
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

// ========================================
// SKILL MATCHING
// ========================================

function skillExistsInText(text, skill) {
  const normalizedText =
    normalizeSkill(text);

  const normalizedSkill =
    normalizeSkill(skill);

  // Special handling for Node.js
  if (normalizedSkill === "node.js") {
    return (
      normalizedText.includes("node.js") ||
      normalizedText.includes("node js")
    );
  }

  // Special handling for REST API
  if (
    normalizedSkill === "rest api" ||
    normalizedSkill === "restful api"
  ) {
    return (
      normalizedText.includes("rest api") ||
      normalizedText.includes("restful api")
    );
  }

  // Word-boundary matching
  const escapedSkill =
    normalizedSkill.replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&"
    );

  const regex = new RegExp(
    `(^|[^a-z0-9+#])${escapedSkill}([^a-z0-9+#]|$)`,
    "i"
  );

  return regex.test(normalizedText);
}

// ========================================
// GET ALL JOBS
// ========================================

router.get("/", async (req, res) => {
  try {
    const { data, error } =
      await supabase
        .from("job_applications")
        .select("*")
        .order("created_at", {
          ascending: false,
        });

    if (error) {
      return res.status(500).json({
        error: error.message,
      });
    }

    res.json(data);
  } catch (error) {
    console.error(
      "GET jobs error:",
      error
    );

    res.status(500).json({
      error:
        "Failed to fetch job applications",
    });
  }
});

// ========================================
// CREATE JOB
// ========================================

router.post("/", async (req, res) => {
  try {
    const {
      company_name,
      job_title,
      job_url,
      location,
      salary,
      status,
      applied_date,
      deadline,
      notes,
      match_score,
      matched_skills,
      missing_skills,
    } = req.body;

    if (
      !company_name ||
      !job_title
    ) {
      return res.status(400).json({
        error:
          "Company name and job title are required",
      });
    }

    const { data, error } =
      await supabase
        .from("job_applications")
        .insert([
          {
            company_name,
            job_title,
            job_url:
              job_url || null,
            location:
              location || null,
            salary:
              salary || null,
            status:
              status || "Applied",
            applied_date:
              applied_date || null,
            deadline:
              deadline || null,
            notes:
              notes || null,

            match_score:
              match_score ?? null,

            matched_skills:
              matched_skills || [],

            missing_skills:
              missing_skills || [],
          },
        ])
        .select();

    if (error) {
      return res.status(500).json({
        error: error.message,
      });
    }

    res.status(201).json(
      data[0]
    );
  } catch (error) {
    console.error(
      "POST job error:",
      error
    );

    res.status(500).json({
      error:
        "Failed to create job application",
    });
  }
});

// ========================================
// AI JOB ANALYZER
// ========================================

router.post(
  "/analyze",
  async (req, res) => {
    try {
      const {
        job_description,
        my_skills,
      } = req.body;

      // ------------------------------------
      // VALIDATION
      // ------------------------------------

      if (
        !job_description ||
        !job_description.trim()
      ) {
        return res.status(400).json({
          error:
            "Job description is required",
        });
      }

      if (
        !my_skills ||
        !my_skills.trim()
      ) {
        return res.status(400).json({
          error:
            "Your skills are required",
        });
      }

      // ------------------------------------
      // NORMALIZE JD
      // ------------------------------------

      const text =
        job_description.toLowerCase();

      // ------------------------------------
      // PARSE USER SKILLS
      // Supports:
      // comma
      // newline
      // semicolon
      // ------------------------------------

      const userSkills =
        my_skills
          .split(/[,;\n]+/)
          .map(
            (skill) =>
              normalizeSkill(skill)
          )
          .filter(Boolean);

      console.log(
        "User skills:",
        userSkills
      );

      // ------------------------------------
      // DETECT REQUIRED SKILLS
      // ------------------------------------

      const detectedSkills =
        skills.filter(
          (skill) =>
            skillExistsInText(
              text,
              skill
            )
        );

      // ------------------------------------
      // MATCH USER SKILLS
      // ------------------------------------

      const matchedSkills =
        detectedSkills.filter(
          (requiredSkill) => {
            return userSkills.some(
              (userSkill) => {
                const normalizedRequired =
                  normalizeSkill(
                    requiredSkill
                  );

                const normalizedUser =
                  normalizeSkill(
                    userSkill
                  );

                // Node aliases
                if (
                  normalizedRequired ===
                  "node.js"
                ) {
                  return (
                    normalizedUser ===
                      "node.js" ||
                    normalizedUser ===
                      "node js" ||
                    normalizedUser ===
                      "node"
                  );
                }

                // REST API aliases
                if (
                  normalizedRequired ===
                    "rest api" ||
                  normalizedRequired ===
                    "restful api"
                ) {
                  return (
                    normalizedUser ===
                      "rest api" ||
                    normalizedUser ===
                      "restful api"
                  );
                }

                return (
                  normalizedRequired ===
                  normalizedUser
                );
              }
            );
          }
        );

      // ------------------------------------
      // MISSING SKILLS
      // ------------------------------------

      const missingSkills =
        detectedSkills.filter(
          (skill) =>
            !matchedSkills.includes(
              skill
            )
        );

      // ------------------------------------
      // MATCH SCORE
      // ------------------------------------

      let matchScore = 0;

      if (
        detectedSkills.length >
        0
      ) {
        matchScore =
          Math.round(
            (matchedSkills.length /
              detectedSkills.length) *
              100
          );
      }

      // ------------------------------------
      // EXPERIENCE
      // ------------------------------------

      const experiencePatterns = [
        /(\d+)\+?\s*years?\s*(?:of\s*)?experience/gi,
        /(\d+)\s*-\s*(\d+)\s*years?/gi,
      ];

      const experienceRequirements =
        [];

      for (
        const pattern of experiencePatterns
      ) {
        const matches =
          text.match(pattern);

        if (matches) {
          experienceRequirements.push(
            ...matches
          );
        }
      }

      // ------------------------------------
      // RESPONSE
      // ------------------------------------

      res.json({
        success: true,

        summary:
          "Job description analyzed successfully.",

        skills:
          detectedSkills,

        skill_count:
          detectedSkills.length,

        matched_skills:
          matchedSkills,

        matched_skill_count:
          matchedSkills.length,

        missing_skills:
          missingSkills,

        missing_skill_count:
          missingSkills.length,

        match_score:
          matchScore,

        experience:
          experienceRequirements.length >
          0
            ? experienceRequirements
            : ["Not specified"],

        analyzed_at:
          new Date().toISOString(),
      });
    } catch (error) {
      console.error(
        "AI analysis error:",
        error
      );

      res.status(500).json({
        error:
          "Failed to analyze job description",
      });
    }
  }
);

// ========================================
// UPDATE JOB
// ========================================

router.put(
  "/:id",
  async (req, res) => {
    try {
      const { id } =
        req.params;

      const {
        company_name,
        job_title,
        job_url,
        location,
        salary,
        status,
        applied_date,
        deadline,
        notes,
        match_score,
        matched_skills,
        missing_skills,
      } = req.body;

      if (
        !company_name ||
        !job_title
      ) {
        return res.status(400).json({
          error:
            "Company name and job title are required",
        });
      }

      const { data, error } =
        await supabase
          .from(
            "job_applications"
          )
          .update({
            company_name,
            job_title,
            job_url:
              job_url || null,
            location:
              location || null,
            salary:
              salary || null,
            status:
              status || "Applied",
            applied_date:
              applied_date || null,
            deadline:
              deadline || null,
            notes:
              notes || null,

            match_score:
              match_score ?? null,

            matched_skills:
              matched_skills || [],

            missing_skills:
              missing_skills || [],
          })
          .eq("id", id)
          .select();

      if (error) {
        return res.status(500).json({
          error:
            error.message,
        });
      }

      if (
        !data ||
        data.length === 0
      ) {
        return res.status(404).json({
          error:
            "Job application not found",
        });
      }

      res.json(data[0]);
    } catch (error) {
      console.error(
        "PUT job error:",
        error
      );

      res.status(500).json({
        error:
          "Failed to update job application",
      });
    }
  }
);

// ========================================
// DELETE JOB
// ========================================

router.delete(
  "/:id",
  async (req, res) => {
    try {
      const { id } =
        req.params;

      const { error } =
        await supabase
          .from(
            "job_applications"
          )
          .delete()
          .eq("id", id);

      if (error) {
        return res.status(500).json({
          error:
            error.message,
        });
      }

      res.json({
        message:
          "Job application deleted successfully",
      });
    } catch (error) {
      console.error(
        "DELETE job error:",
        error
      );

      res.status(500).json({
        error:
          "Failed to delete job application",
      });
    }
  }
);

// ========================================
// EXPORT
// ========================================

module.exports = router;