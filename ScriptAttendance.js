let studentList = [];
let studentPasswordViewers = [
  "Carusakti Mataji",
  "Ajit Krishna Prabhuji",
  "Amani Nitai Prabhuji",
  "Kasturi Keshavi Mataji",
];
let currentSlotDetails = "";
let attendanceTimestampMap = new Map();
let slot_instructions = {
  "Sleeping Slot": [
    "Students have brushed their teeth",
    "Tomorrow's clothes arranged",
    "Missing essentials(brush, toothpaste, etc) taken by the student",
    "Water bottle filled",
    "Bedsheet on mattress",
    "Air cooler tank filled",
  ],
  "Wake up Slot": [
    "Students out of bed",
    "Students drank water",
    "Taken their bathrrom kit",
    "Taken undergarments and towel",
    "Went to bath",
  ],
  "Morning Program Slot": [
    "Wearing proper school uniform(Kurta and Plain dhoti/lower)",
    "Hair oiled",
    "Wearing undergarments",
    "Full body Tilak",
    "Towel and wet clothes hung on rope",
  ],
};
let time_slots = {
  Mon: {
    "19:30 - 23:00": "Sleeping Slot",  
    "04:00 - 05:30": "Wake up Slot",
    "05:35 - 06:40": "Morning Program Slot",
  },
  Sun: {
    "19:30 - 23:00": "Sleeping Slot",
    "03:30 - 05:00": "Wake up Slot",
    "05:05 - 06:10": "Morning Program Slot",
  },
  Others: {
    "19:30 - 23:00": "Sleeping Slot",
    "03:30 - 05:00": "Wake up Slot",
    "05:05 - 06:10": "Morning Program Slot",
  },
};

function populateStudentMultiSelectDropdown(outId, inArr, name, category = "") {
  const container = document.getElementById(outId);
  container.innerHTML = "";

  const filteredStudents = category
    ? inArr.filter((student) => student.includes(category))
    : inArr;

  filteredStudents.forEach((student, index) => {
    const studentId = `student-${index}`;

    const option = document.createElement("div");
    option.classList.add("options");

    option.innerHTML = `
      <input type="checkbox" id="${studentId}" name="${name}" value="${student}" class="custom-checkbox">
      <label for="${studentId}" class="custom-label-student">${student}</label>
    `;

    container.appendChild(option);
  });

  return filteredStudents.length; // Return the count of students displayed
}

async function openAttendanceWindow(view = 0) {
  // Start loader immediately on button click
  IsLoading(true);

  let user_split_arr = selectedUser.name.split(" ");
  let user_gender = user_split_arr[user_split_arr.length - 1];

  try {
    const schoolLat = user_gender == "Prabhuji" ? GG_LAT : HKB_LAT;
    const schoolLng = user_gender == "Prabhuji" ? GG_LONG : HKB_LONG;
    const allowedRadius = 150;

    let now = new Date();
    let ignoreTeachers = [];
    let result = 0;

    currentSlotDetails = getCurrentTimeSlotInstructions();

    let formOpenTime = now.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });

    const instructionsBox = document.getElementById("instructionsBox");
    let attendanceHeading = document.getElementById("attendanceHeading");
    let markAttButton = document.getElementById("mark_attendance_button");
    let instructionsRoot = document.querySelector(".instructions");

    console.log(formOpenTime);

    attendanceTimestampMap.clear();
    attendanceTimestampMap.set(selectedUser.name, formOpenTime);

    if (view == 0) {
      if (currentSlotDetails == null) {
        SHOW_INFO_POPUP(
          "⚠️ Cannot mark attendance outside of defined slot hours!",
        );
        return;
      }

      // Check current location
      if (!ignoreTeachers.includes(selectedUser.name)) {
        try {
          result = await checkLocation(schoolLat, schoolLng, allowedRadius);
        } catch (error) {
          console.error(error);

          if (error.message)
            SHOW_ERROR_POPUP(
              `❌ Action Disallowed ❌\n\nERROR: ${error.message}`,
            );

          return;
        }

        if (result !== 1) {
          SHOW_ERROR_POPUP(
            `❌ Action Disallowed ❌\n\n⚠️ Your current location ${result.split("%")[1]} is ${result.split("%")[0]} away from Gurukul.\n\nAttendance can only be marked within the hostel campus.`,
          );

          return;
        }

        console.log(`Inside Gurukul!`);
      }

      console.log(currentSlotDetails.name);
      console.log(selectedUser);

      instructionsBox.innerHTML = "";

      currentSlotDetails.instructions.forEach((instruction) => {
        const li = document.createElement("li");
        li.textContent = instruction;
        instructionsBox.appendChild(li);
      });

      attendanceHeading.innerHTML = "Hostel Attendance";
      markAttButton.hidden = false;
      instructionsRoot.hidden = false;
    } else {
      attendanceHeading.innerHTML = "Hostel Residents";
      markAttButton.hidden = true;
      instructionsRoot.hidden = true;
    }

    const outputData = await CALL_API(API_TYPE_CONSTANT.GET_STUDENT_LIST, {
      slotName: view == 0 ? currentSlotDetails.name : "",
      viewOnly: view,
    });

    let studentCount = 0;

    if (outputData?.status && outputData.data) {
      if (typeof outputData.data === "string") {
        if (outputData.data.includes("ERR"))
          SHOW_ERROR_POPUP(outputData.data.split("ERR: ")[1]);
        else SHOW_INFO_POPUP(outputData.data);

        return;
      }

      studentList = outputData.data;

      studentCount = populateStudentMultiSelectDropdown(
        "dynamic-student-list",
        studentList,
        "studentList",
        view == 0 ? user_gender : "",
      );
    } else {
      SHOW_ERROR_POPUP("Unable to fetch the students in the hostel!!");

      return;
    }

    // document.getElementById("selectStudentsHeading_lbl").innerHTML =
    //   selectedUser.name;

    document.getElementById("student-list").innerHTML =
      `Student List (${studentCount})`;

    document
      .getElementById("dynamic-student-list")
      .addEventListener("change", function (e) {
        if (e.target.type === "checkbox") {
          const value = e.target.value;
          const timestamp = new Date();

          if (e.target.checked) {
            attendanceTimestampMap.set(value, timestamp);
          } else {
            attendanceTimestampMap.delete(value);
          }
        }
      });

    SHOW_SPECIFIC_DIV("stdAttendanceContainer");
  } catch (err) {
    SHOW_ERROR_POPUP(
      `⚠️ Unable to open attendance window!\n\nERROR: ${err.message}`,
    );
  } finally {
    IsLoading(false);
  }
}

function getCurrentTimeSlotInstructions() {
  const now = new Date();

  // Current day
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  const today = days[now.getDay()];

  // Decide slot group
  let todaySlots;

  if (today === "Mon") {
    todaySlots = time_slots.Mon;
  } else if (today === "Sun") {
    todaySlots = time_slots.Sun;
  } else {
    todaySlots = time_slots.Others;
  }

  // Current time in minutes
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  // Check all slots
  for (const [timeRange, slotName] of Object.entries(todaySlots)) {
    const [start, end] = timeRange.split(" - ");

    const startMinutes = convertToMinutes(start);

    const endMinutes = convertToMinutes(end);

    let isInSlot = false;

    // Normal slot
    if (startMinutes < endMinutes) {
      isInSlot = currentMinutes >= startMinutes && currentMinutes < endMinutes;
    }

    // Cross midnight slot
    else {
      isInSlot = currentMinutes >= startMinutes || currentMinutes < endMinutes;
    }

    if (isInSlot) {
      // END TIME
      const submissionTime = formatMinutes(endMinutes - 5);

      return {
        day: today,
        name: slotName,
        timeRange: timeRange,
        end: end,

        instructions: [
          `To be submitted before ${submissionTime}`,

          ...(slot_instructions[slotName] || []),
        ],
      };
    }
  }

  return null;
}

async function markAttendance() {
  let now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const endMinutes = convertToMinutes(currentSlotDetails.end);

  if (currentMinutes > endMinutes) {
    SHOW_ERROR_POPUP(
      `❌ Action Disallowed ❌\n\n⚠️ Submission time EXCEEDS the slot end time!`,
    );
    SHOW_SPECIFIC_DIV("menuPopup");
    return;
  }

  const payload = Object.fromEntries(attendanceTimestampMap);

  console.log(payload);

  const outputData = await CALL_API(
    API_TYPE_CONSTANT.SUBMIT_STUDENT_ATTENDANCE,
    {
      slotName: currentSlotDetails.name,
      timeMap: payload,
      user: selectedUser.name,
    },
  );

  if (
    outputData?.status &&
    outputData.data &&
    typeof outputData.data === "string"
  ) {
    console.log(outputData.data);
    if (outputData.data == "ok")
      SHOW_SUCCESS_POPUP("Response submitted Successfully!", () =>
        SHOW_SPECIFIC_DIV("menuPopup"),
      );
    else
      SHOW_ERROR_POPUP(
        "Unable to submit data !!\n\n" + outputData.data.split("ERR: ")[1],
      );
  } else SHOW_ERROR_POPUP("Unable to submit data !!");

  return;
}

function formatMinutes(totalMinutes) {
  // Handle negative
  if (totalMinutes < 0) {
    totalMinutes += 24 * 60;
  }

  let hours = Math.floor(totalMinutes / 60);

  let minutes = totalMinutes % 60;

  const ampm = hours >= 12 ? "PM" : "AM";

  hours = hours % 12;

  if (hours === 0) {
    hours = 12;
  }

  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")} ${ampm}`;
}

async function getStudentDetails(inputLeaveFlag = 0) {
  const outputData = await CALL_API(API_TYPE_CONSTANT.STUDENT_DETAILS, {
    leaveFlag: inputLeaveFlag,
  });
  const studentTbody = document.getElementById("studentTable");
  const studentSearch = document.getElementById("searchStudent");
  let studentsDetailsArr = [];

  try {
    document.getElementById("passwordHeader").style.display =
      studentPasswordViewers.includes(selectedUser.name) && inputLeaveFlag == 0
        ? ""
        : "none";

    document.getElementById("hostelHeader").style.display =
      inputLeaveFlag == 0 ? "" : "none";
    document.getElementById("parentHeader").style.display =
      inputLeaveFlag == 0 ? "" : "none";

    document.getElementById("showStudentsHeading_lbl").innerHTML =
      selectedUser.name;

    document.getElementById("studentDetailsHeader").innerHTML =
      inputLeaveFlag == 0
        ? "Student Details"
        : `Student Leaves on: ${outputData.data.leave_dt}`;
  } catch (Exception) {}

  function render(list) {
    studentTbody.innerHTML = "";

    list.forEach((student) => {
      studentTbody.innerHTML += `
        <tr>
            <td>${student[0]}</td>
            <td>${student[1]}</td>
            ${
              inputLeaveFlag == 0
                ? `<td>${student[2]}</td><td>${student[3]}<br/><a href="tel:${student[4]}">${student[4]}</a><br/><br/>${student[5]}<br/><a href="tel:${student[6]}">${student[6]}</a></td> ${studentPasswordViewers.includes(selectedUser.name) ? `<td>${student[7]}</td>` : ""}`
                : ""
            }
        </tr>`;
    });
  }

  studentSearch.addEventListener("input", () => {
    const text = studentSearch.value.toLowerCase();

    const filtered = studentsDetailsArr.filter(
      (student) =>
        student[0].toLowerCase().includes(text) ||
        student[1].toLowerCase().includes(text),
    );

    render(filtered);
  });

  if (outputData?.status && outputData.data) {
    if (typeof outputData.data === "string") {
      if (outputData.data.includes("ERR"))
        SHOW_ERROR_POPUP(outputData.data.split("ERR: ")[1]);
      else SHOW_INFO_POPUP(outputData.data);
      return;
    }

    if (outputData.data.output.length == 0) {
      SHOW_INFO_POPUP(`Unable to fetch Details!`);
      return;
    }

    studentsDetailsArr = outputData.data.output;

    console.log(studentsDetailsArr);

    render(studentsDetailsArr);

    SHOW_SPECIFIC_DIV("stdDetailsContainer");
  } else {
    SHOW_ERROR_POPUP("Unable to fetch student details!!");
    return;
  }
}
