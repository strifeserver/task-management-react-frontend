import Swal from 'sweetalert2';

export const showLoading = (title = 'Loading...') => {
  Swal.fire({
    title,
    allowOutsideClick: false,
    allowEscapeKey: false,
    didOpen: () => Swal.showLoading(),
  });
};

export const hideLoading = () => {
  if (Swal.isVisible()) {
    Swal.close();
  }
};
