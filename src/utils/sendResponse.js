const sendResponse = (res, statusCode, message, data = null) => {
  const response = {
    status: "success",
    message,
  };

  if (data !== null && data !== undefined) {
    if (typeof data === "object" && !Array.isArray(data)) {
      Object.assign(response, data);
    } else {
      response.data = data;
    }
  }

  return res.status(statusCode).json(response);
};

module.exports = sendResponse;
